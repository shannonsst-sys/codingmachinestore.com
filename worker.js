// Live-chat backend for codingmachinestore.com.
//
// Visitor messages are stored in Durable Objects (one per chat session) and
// indexed in a single inbox object. Contact details (WhatsApp / email) are
// NEVER stored here — they are forwarded to Formspree only, so they only
// ever appear in the store's email inbox.
// Agent replies are NOT sent through this worker: Muse writes them as static
// JSON files (public/chat/<sessionId>.json) in the site repo, which keeps the
// reply path authenticated (GitHub) instead of exposing an unauthenticated
// reply endpoint. For speed, the thread route below reads those files
// straight from GitHub (raw.githubusercontent.com) instead of waiting for a
// site deploy, so a reply shows up in the visitor's chat seconds after it
// is pushed.
//
// Routes:
//   POST /api/chat/send {sessionId, name, contact, message, page}
//   GET  /api/chat/thread?session=<id>   -> {messages: [{role, text, name, ts}], ipHash, replies: [{text, ts}]}
//   GET  /api/chat/inbox                 -> {sessions: [{sessionId, name, lastTs, lastText, ipHash}]}
//
// Each session is tagged with a salted, truncated hash of the visitor's IP
// (cf-connecting-ip). The salt lives only in the inbox Durable Object and is
// never exposed, so the hash lets the responder recognise repeat visitors
// for the reply limits without revealing any visitor's IP. The raw IP is
// never stored anywhere.

const FORMSPREE_URL = 'https://formspree.io/f/xppalleq';
const REPLY_RAW_BASE = 'https://raw.githubusercontent.com/shannonsst-sys/codingmachinestore.com/main/public/chat/';
const MAX_TEXT = 1000;
const MAX_PER_MINUTE = 5;
const MAX_MESSAGES = 200;

const clean = (v, max) => String(v ?? '').replace(/<[^>]*>/g, '').trim().slice(0, max);
const ok = (data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
const isSessionId = (v) => /^[A-Za-z0-9-]{8,64}$/.test(v || '');
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

// Salted, truncated hash of a visitor IP. The salt is generated once inside
// the inbox Durable Object and never leaves the Worker, so the hash cannot
// be reversed to an IP. Returns '' when the inbox is unavailable.
async function getIpHash(env, ip) {
  if (!env.CHAT_INBOX) return '';
  try {
    const stub = env.CHAT_INBOX.get(env.CHAT_INBOX.idFromName('inbox'));
    const res = await stub.fetch('https://do/salt');
    if (!res.ok) return '';
    const { salt } = await res.json();
    if (!salt) return '';
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(salt + ':' + ip));
    return hex(digest).slice(0, 12);
  } catch {
    return '';
  }
}

export class ChatSession {
  constructor(state) { this.storage = state.storage; }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'POST' && url.pathname === '/append') {
      const body = await request.json().catch(() => null);
      const text = clean(body?.text, MAX_TEXT);
      const name = clean(body?.name, 80);
      const ipHash = clean(body?.ipHash, 12);
      if (!text) return ok({ error: 'empty message' }, 400);
      const now = Date.now();
      const messages = (await this.storage.get('messages')) || [];
      const recent = messages.filter((m) => now - m.ts < 60000).length;
      if (recent >= MAX_PER_MINUTE) return ok({ error: 'too many messages, please wait a minute' }, 429);
      messages.push({ role: 'visitor', text, name, ts: now });
      await this.storage.put('messages', messages.slice(-MAX_MESSAGES));
      if (ipHash) await this.storage.put('ipHash', ipHash);
      return ok({ ok: true, ts: now });
    }
    if (request.method === 'GET' && url.pathname === '/thread') {
      const messages = (await this.storage.get('messages')) || [];
      const ipHash = (await this.storage.get('ipHash')) || '';
      return ok({ messages, ipHash });
    }
    return ok({ error: 'not found' }, 404);
  }
}

export class ChatInbox {
  constructor(state) { this.storage = state.storage; }
  async fetch(request) {
    const url = new URL(request.url);
    if (request.method === 'GET' && url.pathname === '/salt') {
      let salt = await this.storage.get('salt');
      if (!salt) {
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        salt = hex(bytes);
        await this.storage.put('salt', salt);
      }
      return ok({ salt });
    }
    if (request.method === 'POST' && url.pathname === '/touch') {
      const body = await request.json().catch(() => null);
      const sessionId = clean(body?.sessionId, 64);
      if (!sessionId) return ok({ error: 'no session' }, 400);
      const index = (await this.storage.get('index')) || {};
      index[sessionId] = {
        sessionId,
        name: clean(body?.name, 80),
        lastTs: Number(body?.lastTs) || Date.now(),
        lastText: clean(body?.lastText, 120),
        ipHash: clean(body?.ipHash, 12),
      };
      const keys = Object.keys(index).sort((a, b) => index[a].lastTs - index[b].lastTs);
      for (const k of keys.slice(0, Math.max(0, keys.length - 200))) delete index[k];
      await this.storage.put('index', index);
      return ok({ ok: true });
    }
    if (request.method === 'GET' && url.pathname === '/list') {
      const index = (await this.storage.get('index')) || {};
      const sessions = Object.values(index).sort((a, b) => b.lastTs - a.lastTs).slice(0, 100);
      return ok({ sessions });
    }
    if (request.method === 'GET' && url.pathname === '/resume') {
      // Most recent session for one visitor (identified by salted ipHash).
      // Lets a visitor whose browser storage was cleared pick up their last
      // chat instead of starting over. Only the latest session is returned.
      const ipHash = clean(url.searchParams.get('ipHash'), 12);
      if (!ipHash) return ok({ sessionId: null });
      const index = (await this.storage.get('index')) || {};
      const mine = Object.values(index).filter((s) => s.ipHash === ipHash);
      if (!mine.length) return ok({ sessionId: null });
      mine.sort((a, b) => b.lastTs - a.lastTs);
      return ok({ sessionId: mine[0].sessionId });
    }
    return ok({ error: 'not found' }, 404);
  }
}

// Agent replies live in the repo (public/chat/<session>.json), pushed by the
// responder. Read them straight from GitHub so a reply shows up seconds
// after it is pushed, without waiting for a site deploy. A cache-busting
// query param forces a fresh read (GitHub's CDN can otherwise serve a
// stale 404 for a file that was just created). Returns { replies, closed }
// — closed is true once the agent ended the session (5th reply with no
// useful info); [] / false when there is no reply file yet or GitHub is
// unreachable.
async function fetchReplyFile(sessionId) {
  try {
    const res = await fetch(REPLY_RAW_BASE + sessionId + '.json?t=' + Date.now(), { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return { replies: [], closed: false };
    const data = await res.json();
    return {
      replies: Array.isArray(data.replies) ? data.replies : [],
      closed: data.closed === true,
    };
  } catch {
    return { replies: [], closed: false };
  }
}

async function forwardToFormspree(data) {  try {
    const res = await fetch(FORMSPREE_URL, {
      method: 'POST',
      headers: { 'content-type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        _subject: 'New live chat message — Coding Machine Store',
        form_type: 'live-chat',
        session_id: data.sessionId,
        name: data.name,
        contact: data.contact,
        message: data.message,
        page: data.page,
      }),
      signal: AbortSignal.timeout(5000),
    });
    return res.ok;
  } catch {
    return false; // email copy is best-effort; the DO already stored the message
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/chat/')) {
      if (url.pathname === '/api/chat/send' && request.method === 'POST') {
        const body = await request.json().catch(() => null);
        const sessionId = clean(body?.sessionId, 64);
        const message = clean(body?.message, MAX_TEXT);
        const name = clean(body?.name, 80) || 'Visitor';
        const contact = clean(body?.contact, 120);
        const page = clean(body?.page, 200);
        if (!isSessionId(sessionId)) return ok({ error: 'bad session' }, 400);
        if (!message) return ok({ error: 'empty message' }, 400);
        if (!env.CHAT_SESSIONS || !env.CHAT_INBOX) {
          // Durable Objects not bound yet: still forward to email so nothing is lost.
          const emailed = await forwardToFormspree({ sessionId, name, contact, message, page });
          return ok({ ok: true, stored: false, emailed });
        }
        const ip = request.headers.get('cf-connecting-ip') || 'unknown';
        const ipHash = await getIpHash(env, ip);
        const sessionStub = env.CHAT_SESSIONS.get(env.CHAT_SESSIONS.idFromName('session:' + sessionId));
        const saved = await sessionStub.fetch('https://do/append', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ text: message, name, ipHash }),
        });
        if (!saved.ok) return ok({ error: 'could not save message, please try again' }, saved.status);
        const { ts } = await saved.json();
        const inboxStub = env.CHAT_INBOX.get(env.CHAT_INBOX.idFromName('inbox'));
        await inboxStub.fetch('https://do/touch', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ sessionId, name, lastTs: ts, lastText: message, ipHash }),
        });
        const emailed = await forwardToFormspree({ sessionId, name, contact, message, page });
        return ok({ ok: true, ts, emailed });
      }
      if (url.pathname === '/api/chat/thread' && request.method === 'GET') {
        const sessionId = clean(url.searchParams.get('session'), 64);
        if (!isSessionId(sessionId)) return ok({ error: 'bad session' }, 400);
        if (!env.CHAT_SESSIONS) return ok({ messages: [], replies: [], closed: false });
        const stub = env.CHAT_SESSIONS.get(env.CHAT_SESSIONS.idFromName('session:' + sessionId));
        const res = await stub.fetch('https://do/thread');
        const data = await res.json();
        const replyFile = await fetchReplyFile(sessionId);
        data.replies = replyFile.replies;
        data.closed = replyFile.closed;
        return ok(data, res.status);
      }
      if (url.pathname === '/api/chat/inbox' && request.method === 'GET') {
        if (!env.CHAT_INBOX) return ok({ sessions: [] });
        const stub = env.CHAT_INBOX.get(env.CHAT_INBOX.idFromName('inbox'));
        const res = await stub.fetch('https://do/list');
        return ok(await res.json(), res.status);
      }
      if (url.pathname === '/api/chat/resume' && request.method === 'GET') {
        // Resume the visitor's most recent chat (by salted IP hash) when
        // their browser storage was cleared and they have no session id.
        // The IP itself is never stored or returned — only its salted hash
        // is used to look the session up.
        const ip = request.headers.get('cf-connecting-ip') || 'unknown';
        const ipHash = await getIpHash(env, ip);
        if (!ipHash || !env.CHAT_INBOX || !env.CHAT_SESSIONS) return ok({ sessionId: null });
        const inboxStub = env.CHAT_INBOX.get(env.CHAT_INBOX.idFromName('inbox'));
        const r = await inboxStub.fetch('https://do/resume?ipHash=' + encodeURIComponent(ipHash));
        const { sessionId } = await r.json();
        if (!sessionId || !isSessionId(sessionId)) return ok({ sessionId: null });
        const stub = env.CHAT_SESSIONS.get(env.CHAT_SESSIONS.idFromName('session:' + sessionId));
        const res = await stub.fetch('https://do/thread');
        const data = await res.json();
        const replyFile = await fetchReplyFile(sessionId);
        return ok({ sessionId, messages: data.messages || [], replies: replyFile.replies, closed: replyFile.closed, ipHash });
      }
      return ok({ error: 'not found' }, 404);
    }
    return env.ASSETS.fetch(request);
  },
};
