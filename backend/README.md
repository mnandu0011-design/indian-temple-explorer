# Account backend

This package contains the Flask account API for the Login and User Dashboard.

- `GET /api/account`: verified current user's account and profile
- `PUT /api/account/profile`: update the current user's display name
- `GET /api/account/devices`: list the current user's recent login devices
- `POST /api/account/devices`: record the current user's login device

## Authentication and security

The frontend uses Supabase Auth email/password registration and login. It sends
the current Supabase access token as a Bearer token to these Flask endpoints.
The backend verifies that token with Supabase Auth before querying Postgres.
Database requests use the same user token, so Supabase Row Level Security
policies remain active. Do not put a Supabase service-role key in frontend code
or use it to bypass the user's Row Level Security policies.

The existing app config supplies the current Supabase URL and publishable key
as defaults. Render may override them with `SUPABASE_URL` and
`SUPABASE_PUBLISHABLE_KEY` environment variables.
