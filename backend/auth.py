"""Authenticated account API routes for Bharat Temple Darshan.

The browser signs users in with Supabase Auth and sends its short-lived
access token to these Flask endpoints. Flask verifies that token with
Supabase before reading or changing any account row. Row Level Security
continues to enforce per-user access in PostgreSQL.
"""
import json
import os
import urllib.error
import urllib.parse
import urllib.request

from flask import Blueprint, jsonify, request

account_bp = Blueprint("account", __name__)
SUPABASE_URL = os.environ.get(
    "SUPABASE_URL", "https://snhxezwyymoyhpecrucj.supabase.co"
).rstrip("/")
SUPABASE_PUBLISHABLE_KEY = os.environ.get(
    "SUPABASE_PUBLISHABLE_KEY",
    "sb_publishable_1-YLmqurY-339E_nho5zbQ_gEId6giE",
)


def _supabase_request(path, access_token, method="GET", payload=None, prefer=None):
    """Call Supabase using the signed-in user's JWT, never a service-role key."""
    if not SUPABASE_PUBLISHABLE_KEY:
        raise RuntimeError("SUPABASE_PUBLISHABLE_KEY is not configured.")
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {
        "apikey": SUPABASE_PUBLISHABLE_KEY,
        "Authorization": "Bearer " + access_token,
        "Content-Type": "application/json",
        "Accept": "application/json",
    }
    if prefer:
        headers["Prefer"] = prefer
    req = urllib.request.Request(
        SUPABASE_URL + path, data=body, method=method, headers=headers
    )
    try:
        with urllib.request.urlopen(req, timeout=12) as response:
            raw = response.read().decode("utf-8")
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as exc:
        detail = exc.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(detail)
            message = parsed.get("message") or parsed.get("msg")
        except (ValueError, AttributeError):
            message = None
        raise ValueError(message or "Supabase rejected the account request.") from exc


def _current_user():
    """Return (user, token, error_response); the user comes from verified JWT."""
    header = request.headers.get("Authorization", "")
    if not header.startswith("Bearer "):
        return None, None, (jsonify({"error": "Please sign in to access your account."}), 401)
    token = header[7:].strip()
    if not token or len(token) > 8192:
        return None, None, (jsonify({"error": "Invalid sign-in token."}), 401)
    try:
        user = _supabase_request("/auth/v1/user", token)
        if not user or not user.get("id"):
            return None, None, (jsonify({"error": "Your session is invalid. Please sign in again."}), 401)
        return user, token, None
    except (ValueError, RuntimeError, urllib.error.URLError):
        return None, None, (jsonify({"error": "Could not verify your session. Please sign in again."}), 401)


@account_bp.get("/api/account")
def get_account():
    user, token, error = _current_user()
    if error:
        return error
    try:
        query = urllib.parse.urlencode({
            "select": "display_name,created_at,updated_at",
            "id": "eq." + user["id"],
            "limit": "1",
        })
        rows = _supabase_request("/rest/v1/profiles?" + query, token)
        return jsonify({"user": user, "profile": rows[0] if rows else None})
    except (ValueError, RuntimeError, urllib.error.URLError):
        return jsonify({"error": "Could not load account details."}), 502


@account_bp.put("/api/account/profile")
def update_profile():
    user, token, error = _current_user()
    if error:
        return error
    payload = request.get_json(silent=True) or {}
    display_name = str(payload.get("display_name", "")).strip()
    if not display_name or len(display_name) > 100:
        return jsonify({"error": "Name is required and must be 100 characters or fewer."}), 400
    try:
        query = urllib.parse.urlencode({"on_conflict": "id"})
        _supabase_request(
            "/rest/v1/profiles?" + query,
            token,
            method="POST",
            payload={"id": user["id"], "display_name": display_name},
            prefer="resolution=merge-duplicates,return=minimal",
        )
        return jsonify({"ok": True, "display_name": display_name})
    except (ValueError, RuntimeError, urllib.error.URLError):
        return jsonify({"error": "Could not save your profile. Please try again."}), 502


@account_bp.get("/api/account/devices")
def get_login_devices():
    user, token, error = _current_user()
    if error:
        return error
    try:
        query = urllib.parse.urlencode({
            "select": "device_type,browser,operating_system,screen_width,screen_height,timezone,language,last_login_at",
            "user_id": "eq." + user["id"],
            "order": "last_login_at.desc",
            "limit": "10",
        })
        rows = _supabase_request("/rest/v1/login_devices?" + query, token)
        return jsonify({"devices": rows or []})
    except (ValueError, RuntimeError, urllib.error.URLError):
        return jsonify({"error": "Could not load login device history."}), 502


@account_bp.post("/api/account/devices")
def record_login_device():
    user, token, error = _current_user()
    if error:
        return error
    payload = request.get_json(silent=True) or {}
    allowed = (
        "device_type", "browser", "operating_system", "screen_width",
        "screen_height", "timezone", "language", "user_agent",
    )
    device = {key: payload[key] for key in allowed if payload.get(key) is not None}
    device["user_id"] = user["id"]
    try:
        _supabase_request("/rest/v1/login_devices", token, method="POST", payload=device)
        return jsonify({"ok": True}), 201
    except (ValueError, RuntimeError, urllib.error.URLError):
        return jsonify({"error": "Could not record this login device."}), 502
