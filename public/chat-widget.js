/* Live chat widget for codingmachinestore.com.
 * Visitor messages go to /api/chat/send (stored in a Durable Object and
 * forwarded to the store's email). Agent replies are published as static
 * JSON files at /chat/<sessionId>.json in the site repo; the worker reads
 * them straight from GitHub and serves them on /api/chat/thread, which this
 * widget polls every 5 seconds — so a reply shows up seconds after it is
 * written, without waiting for a site deploy.
 * Contact details are only sent to the store's email — never stored in the
 * chat thread. Visitor messages are kept in localStorage so the thread
 * survives a reload. */
(function () {
  var API = '/api/chat';
  var WHATSAPP_URL = 'https://wa.me/8618702620038';

  var panel = document.getElementById('cms-chat-panel');
  var toggles = Array.prototype.slice.call(document.querySelectorAll('[data-chat-toggle]'));
  var toggle = toggles[0];
  if (!panel || !toggle) return;
  var closeBtn = panel.querySelector('.chat-close');
  var messagesEl = document.getElementById('cms-chat-messages');
  var chipsEl = document.getElementById('cms-chat-chips');
  var form = document.getElementById('cms-chat-form');
  var nameInput = form.querySelector('[name="chat-name"]');
  var contactInput = form.querySelector('[name="chat-contact"]');
  var messageInput = form.querySelector('[name="chat-message"]');
  var detailsEl = document.getElementById('cms-chat-details');
  var identityBtn = document.getElementById('cms-chat-identity');
  var leaveContactBtn = document.getElementById('cms-chat-leave-contact');
  var newChatBtn = document.getElementById('cms-chat-new');
  var errorEl = document.getElementById('cms-chat-error');
  function chatBadges() {
    return toggles.map(function (btn) { return btn.querySelector('.chat-badge'); }).filter(Boolean);
  }
  function setChatBadge(visible) {
    chatBadges().forEach(function (badge) {
      badge.hidden = !visible;
      if (visible) badge.textContent = '1';
    });
  }
  function setChatExpanded(value) {
    toggles.forEach(function (btn) { btn.setAttribute('aria-expanded', value ? 'true' : 'false'); });
  }
  var toastEl = document.getElementById('cms-chat-toast');
  var toastTextEl = document.getElementById('cms-chat-toast-text');
  var toastTimer = null;
  // "New chat" is a testing tool, not a visitor feature: it lets one visitor
  // restart the 5-round limit, so it only appears when the page is opened
  // with ?newchat=1 (the owner testing the site). Regular visitors never
  // see it, so the 5-round / per-IP limits cannot be dodged.
  if (newChatBtn && /(?:^|[?&])newchat=1(?:&|$)/.test(location.search)) {
    newChatBtn.hidden = false;
  }

  // Pop-up preview of the latest reply when the panel is closed, so a
  // visitor never misses a reply (a tiny badge alone is easy to overlook).
  function showToast(text) {
    if (!toastEl) return;
    var snippet = String(text || '').replace(/\s+/g, ' ').trim();
    if (snippet.length > 100) snippet = snippet.slice(0, 100) + '…';
    toastTextEl.textContent = snippet;
    toastEl.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 20000);
  }
  function hideToast() {
    if (!toastEl) return;
    toastEl.hidden = true;
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null; }
  }

  function uuid() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, function (c) {
      var r = (Math.random() * 16) | 0;
      return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
    });
  }
  function load(key, fallback) {
    try {
      var v = JSON.parse(localStorage.getItem(key));
      return v == null ? fallback : v;
    } catch (e) {
      return fallback;
    }
  }
  function save(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {}
  }
  function timeStr(ts) {
    try {
      return new Date(ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch (e) {
      return '';
    }
  }

  // No session id yet (first visit, or browser storage was cleared): a new
  // id is generated below, but first the widget asks the server whether this
  // IP has a previous chat to pick up (see the resume block near the bottom).
  // The id is only saved once that check has settled.
  var sessionId = load('cms-chat-session', null);
  if (!sessionId) {
    sessionId = uuid();
  }
  var contact = load('cms-chat-contact', null);
  var visitorMsgs = load('cms-chat-messages', []);
  var agentReplies = [];
  var lastSeenAgentTs = load('cms-chat-seen-agent', 0);
  var threadRestored = false;
  var pollTimer = null;
  // Resolves once the session id is final (immediately when one is stored,
  // after the resume check when this is a fresh browser). sendMessage waits
  // for it, so a message can never land in a throwaway session id.
  var sessionReady = Promise.resolve();
  // Instant acknowledgement shown the moment a visitor sends a message, so
  // the chat never sits silent while the real reply is being written.
  var ackVisible = false;
  var ackTimer = null;
  var copy = {};
  try {
    copy = JSON.parse((document.getElementById('cms-chat-copy') || {}).textContent || '{}');
  } catch (e) {
    copy = {};
  }
  var ACK_TEXT = copy.ack || "Thanks! I'm checking the best machine for you — I'll reply here in about a minute.";
  // Contact fields stay out of the way while chatting. They appear when the
  // visitor asks for them (the "Leave your contact" button) or when the
  // agent ends the session (closed flag from the thread), so the store can
  // follow up with a quote at the end of the conversation.
  var detailsOpen = false;
  var sessionClosed = false;

  var GREETING = copy.greeting || "Hi there! This is the Coding Machine Store team. Tell me what you need to print on — cartons, bottles, bags, film? — and how many you need, and I'll point you to the right machine and price.";

  function showError(msg) {
    errorEl.textContent = '';
    errorEl.appendChild(document.createTextNode(msg + ' '));
    var link = document.createElement('a');
    link.href = WHATSAPP_URL;
    link.target = '_blank';
    link.rel = 'noreferrer';
    link.textContent = copy.whatsappInstead || 'Chat on WhatsApp instead';
    errorEl.appendChild(link);
    errorEl.hidden = false;
  }
  function hideError() {
    errorEl.hidden = true;
  }

  function renderIdentity() {
    if (contact && contact.name && contact.contact) {
      detailsEl.hidden = true;
      leaveContactBtn.hidden = true;
      identityBtn.textContent = (copy.chattingAs || 'Chatting as {name} ({contact}) · Change')
        .replace('{name}', contact.name)
        .replace('{contact}', contact.contact);
      identityBtn.hidden = false;
    } else if (detailsOpen || sessionClosed) {
      detailsEl.hidden = false;
      leaveContactBtn.hidden = true;
      identityBtn.hidden = true;
    } else {
      detailsEl.hidden = true;
      leaveContactBtn.hidden = false;
      identityBtn.hidden = true;
    }
  }

  // Reveal the name/contact fields (visitor asked, or the session ended).
  function showDetails() {
    detailsOpen = true;
    renderIdentity();
    nameInput.focus();
  }

  // The agent ended this session: show the contact fields so the visitor
  // can leave a WhatsApp/email for a quote at the end of the conversation.
  function onSessionClosed() {
    if (sessionClosed) return;
    sessionClosed = true;
    showDetails();
  }

  function bubble(role, text, ts) {
    var div = document.createElement('div');
    div.className = 'chat-bubble chat-bubble-' + (role === 'agent' ? 'agent' : 'visitor');
    div.appendChild(document.createTextNode(text));
    var small = document.createElement('small');
    small.textContent = timeStr(ts);
    div.appendChild(small);
    return div;
  }

  function render() {
    messagesEl.textContent = '';
    var all = visitorMsgs
      .map(function (m) { return { role: 'visitor', text: m.text, ts: m.ts }; })
      .concat(agentReplies.map(function (r) { return { role: 'agent', text: r.text, ts: r.ts }; }))
      .sort(function (a, b) { return a.ts - b.ts; });
    if (all.length === 0) {
      messagesEl.appendChild(bubble('agent', GREETING, Date.now()));
    } else {
      all.forEach(function (m) {
        messagesEl.appendChild(bubble(m.role, m.text, m.ts));
      });
      if (ackVisible) messagesEl.appendChild(bubble('agent', ACK_TEXT, Date.now()));
    }
    chipsEl.style.display = visitorMsgs.length ? 'none' : 'flex';
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  // Name/contact are optional up front: visitors chat first. If they filled
  // the details, save them (best effort); never block sending on them.
  function saveContact() {
    var name = nameInput.value.trim();
    var c = contactInput.value.trim();
    if (!name) return;
    contact = { name: name, contact: c };
    save('cms-chat-contact', contact);
    renderIdentity();
  }

  async function sendMessage(text) {
    hideError();
    await sessionReady;
    var res;
    try {
      res = await fetch(API + '/send', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionId,
          name: (contact && contact.name) || 'Visitor',
          contact: (contact && contact.contact) || '',
          message: text,
          page: location.pathname,
        }),
      });
    } catch (e) {
      showError(copy.fail || 'The message could not be sent. Please check your connection or');
      return false;
    }
    if (!res.ok) {
      showError(copy.failNow || 'The message could not be sent right now. Please try again or');
      return false;
    }
    // Use the server timestamp for the local copy, so it matches the copy
    // stored in the chat thread exactly — otherwise the same message shows
    // up twice after a reload (once from localStorage, once from the thread).
    var data = await res.json().catch(function () { return null; });
    var msg = { role: 'visitor', text: text, ts: (data && Number(data.ts)) || Date.now() };
    visitorMsgs.push(msg);
    save('cms-chat-messages', visitorMsgs);
    // Show the instant acknowledgement until the real reply arrives.
    ackVisible = true;
    if (ackTimer) clearTimeout(ackTimer);
    ackTimer = setTimeout(function () { ackVisible = false; render(); }, 120000);
    render();
    startPolling();
    return true;
  }

  // Polls the thread endpoint (visitor messages + agent replies) every 5s.
  // Replies are read from GitHub by the worker, so they appear seconds
  // after the agent writes them — no site deploy in the way.
  async function pollReplies() {
    if (!visitorMsgs.length) return;
    var res;
    try {
      res = await fetch(API + '/thread?session=' + encodeURIComponent(sessionId), { cache: 'no-store' });
    } catch (e) {
      return;
    }
    if (!res.ok) return;
    var data = await res.json().catch(function () { return null; });
    if (!data) return;
    if (data.closed === true) onSessionClosed();
    var changed = false;
    if (Array.isArray(data.messages)) {
      data.messages.forEach(function (m) {
        if (m.role !== 'visitor') return;
        if (!visitorMsgs.some(function (x) { return x.ts === m.ts && x.text === m.text; })) {
          visitorMsgs.push({ role: 'visitor', text: String(m.text || ''), ts: Number(m.ts) || Date.now() });
          changed = true;
        }
      });
    }
    if (Array.isArray(data.replies)) {
      data.replies.forEach(function (r) {
        if (!agentReplies.some(function (x) { return x.ts === r.ts && x.text === r.text; })) {
          agentReplies.push({ text: String(r.text || ''), ts: Number(r.ts) || Date.now() });
          changed = true;
        }
      });
    }
    if (!changed) return;
    visitorMsgs.sort(function (a, b) { return a.ts - b.ts; });
    agentReplies.sort(function (a, b) { return a.ts - b.ts; });
    save('cms-chat-messages', visitorMsgs);
    // A real reply arrived: the instant acknowledgement is no longer needed.
    if (data.replies && data.replies.length) {
      ackVisible = false;
      if (ackTimer) { clearTimeout(ackTimer); ackTimer = null; }
    }
    render();
    if (agentReplies.length) {
      var newest = agentReplies[agentReplies.length - 1];
      if (panel.hidden && newest.ts > lastSeenAgentTs) {
        setChatBadge(true);
        showToast(newest.text);
      }
    }
  }

  async function restoreThread() {
    if (threadRestored) return;
    threadRestored = true;
    var res;
    try {
      res = await fetch(API + '/thread?session=' + encodeURIComponent(sessionId), { cache: 'no-store' });
    } catch (e) {
      return;
    }
    if (!res.ok) return;
    var data = await res.json().catch(function () { return null; });
    if (!data || !Array.isArray(data.messages)) return;
    if (data.closed === true) onSessionClosed();
    var changed = false;
    data.messages.forEach(function (m) {
      if (m.role !== 'visitor') return;
      if (!visitorMsgs.some(function (x) { return x.ts === m.ts && x.text === m.text; })) {
        visitorMsgs.push({ role: 'visitor', text: String(m.text || ''), ts: Number(m.ts) || Date.now() });
        changed = true;
      }
    });
    if (changed) {
      visitorMsgs.sort(function (a, b) { return a.ts - b.ts; });
      save('cms-chat-messages', visitorMsgs);
      render();
    }
  }

  function startPolling() {
    if (pollTimer) return;
    pollTimer = setInterval(pollReplies, 5000);
  }

  function openPanel() {
    panel.hidden = false;
    setChatExpanded(true);
    hideToast();
    restoreThread();
    pollReplies();
    if (agentReplies.length) {
      lastSeenAgentTs = agentReplies[agentReplies.length - 1].ts;
      save('cms-chat-seen-agent', lastSeenAgentTs);
    }
    setChatBadge(false);
    messageInput.focus();
  }
  function closePanel() {
    panel.hidden = true;
    setChatExpanded(false);
  }

  toggles.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (panel.hidden) openPanel();
      else closePanel();
    });
  });
  if (toastEl) toastEl.addEventListener('click', openPanel);
  closeBtn.addEventListener('click', closePanel);
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !panel.hidden) closePanel();
  });
  identityBtn.addEventListener('click', function () {
    showDetails();
  });
  leaveContactBtn.addEventListener('click', function () {
    showDetails();
  });
  // Start a fresh chat: clear the local history and begin a new session, so
  // the panel opens clean (for testing, or when a visitor wants a fresh
  // start). The previous thread stays on the server under its old session.
  newChatBtn.addEventListener('click', function () {
    try {
      localStorage.removeItem('cms-chat-session');
      localStorage.removeItem('cms-chat-messages');
      localStorage.removeItem('cms-chat-contact');
      localStorage.removeItem('cms-chat-seen-agent');
    } catch (e) {}
    sessionId = uuid();
    save('cms-chat-session', sessionId);
    sessionReady = Promise.resolve();
    contact = null;
    visitorMsgs = [];
    agentReplies = [];
    lastSeenAgentTs = 0;
    detailsOpen = false;
    sessionClosed = false;
    ackVisible = false;
    if (ackTimer) { clearTimeout(ackTimer); ackTimer = null; }
    if (pollTimer) { clearInterval(pollTimer); pollTimer = null; }
    nameInput.value = '';
    contactInput.value = '';
    hideError();
    hideToast();
    setChatBadge(false);
    renderIdentity();
    render();
    messageInput.focus();
  });
  chipsEl.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-chip]');
    if (!btn) return;
    messageInput.value = btn.getAttribute('data-chip');
    saveContact();
    var text = messageInput.value.trim();
    messageInput.value = '';
    sendMessage(text);
  });
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var text = messageInput.value.trim();
    if (!text) {
      messageInput.focus();
      return;
    }
    saveContact();
    messageInput.value = '';
    sendMessage(text);
  });

  // Fresh browser (no stored session id): ask the server whether this IP
  // has a previous chat, and pick it up instead of starting over. The
  // server only uses a salted hash of the IP — the IP itself is never
  // stored or sent to the page.
  if (!load('cms-chat-session', null)) {
    sessionReady = fetch(API + '/resume', { cache: 'no-store' })
      .then(function (res) { return res.ok ? res.json() : null; })
      .then(function (data) {
        if (!data || !data.sessionId) { save('cms-chat-session', sessionId); return; }
        sessionId = data.sessionId;
        save('cms-chat-session', sessionId);
        if (data.closed === true) onSessionClosed();
        var changed = false;
        (data.messages || []).forEach(function (m) {
          if (m.role !== 'visitor') return;
          if (!visitorMsgs.some(function (x) { return x.ts === m.ts && x.text === m.text; })) {
            visitorMsgs.push({ role: 'visitor', text: String(m.text || ''), ts: Number(m.ts) || Date.now() });
            changed = true;
          }
        });
        (data.replies || []).forEach(function (r) {
          if (!agentReplies.some(function (x) { return x.ts === r.ts && x.text === r.text; })) {
            agentReplies.push({ text: String(r.text || ''), ts: Number(r.ts) || Date.now() });
            changed = true;
          }
        });
        if (changed) {
          visitorMsgs.sort(function (a, b) { return a.ts - b.ts; });
          agentReplies.sort(function (a, b) { return a.ts - b.ts; });
          save('cms-chat-messages', visitorMsgs);
          render();
          startPolling();
        }
      })
      .catch(function () { save('cms-chat-session', sessionId); });
  }

  if (contact) {
    nameInput.value = contact.name;
    contactInput.value = contact.contact;
  }
  renderIdentity();
  render();
  if (visitorMsgs.length) startPolling();
})();
