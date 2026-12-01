(() => {
  'use strict';
  const panel = document.getElementById('temple-chat-panel');
  const toggle = document.getElementById('temple-chat-toggle');
  const close = document.getElementById('temple-chat-close');
  const form = document.getElementById('temple-chat-form');
  const input = document.getElementById('temple-chat-input');
  const messages = document.getElementById('temple-chat-messages');
  if (!panel || !toggle || !close || !form || !input || !messages) return;

  const addMessage = (role, text) => {
    const node = document.createElement('p');
    node.className = 'chat-message ' + role;
    node.textContent = text;
    messages.appendChild(node);
    messages.scrollTop = messages.scrollHeight;
  };
  const open = () => { panel.hidden = false; toggle.setAttribute('aria-expanded', 'true'); input.focus(); };
  const hide = () => { panel.hidden = true; toggle.setAttribute('aria-expanded', 'false'); toggle.focus(); };
  toggle.addEventListener('click', () => panel.hidden ? open() : hide());
  close.addEventListener('click', hide);

  async function ask(question) {
    const q = String(question || '').trim();
    if (!q) return;
    addMessage('user', q);
    input.value = '';
    input.disabled = true;
    const send = form.querySelector('button[type="submit"]');
    if (send) send.disabled = true;
    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {'Content-Type': 'application/json', 'Accept': 'application/json'},
        body: JSON.stringify({question: q})
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.answer || result.error || 'The assistant could not answer that question.');
      addMessage('assistant', result.answer || 'I could not find that information in the temple data.');
    } catch (error) {
      addMessage('assistant', error.message || 'The temple assistant is temporarily unavailable. Please try again.');
    } finally {
      input.disabled = false;
      if (send) send.disabled = false;
      input.focus();
    }
  }
  form.addEventListener('submit', event => { event.preventDefault(); ask(input.value); });
  panel.querySelectorAll('[data-chat-question]').forEach(button => {
    button.addEventListener('click', () => ask(button.dataset.chatQuestion));
  });
})();