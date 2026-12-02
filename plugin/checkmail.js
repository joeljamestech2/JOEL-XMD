import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const MAIL_API = 'https://api.mail.tm';
const STORE_FILE = path.resolve(process.cwd(), 'tempmail_sessions.json');

function loadSessions() {
  try {
    if (!fs.existsSync(STORE_FILE)) return {};
    const data = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8'));
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function saveSessions(data) {
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

async function createTempAccount() {
  const domRes = await fetch(`${MAIL_API}/domains`);
  if (!domRes.ok) throw new Error(`Domain fetch failed (${domRes.status})`);
  const domJson = await domRes.json();
  const domain = domJson?.['hydra:member']?.[0]?.domain;
  if (!domain) throw new Error('No disposable mail domains available.');

  const address = `joel_${crypto.randomBytes(4).toString('hex')}@${domain}`;
  const password = crypto.randomBytes(10).toString('hex');

  const accRes = await fetch(`${MAIL_API}/accounts`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address, password })
  });
  if (!accRes.ok) throw new Error(`Account creation failed (${accRes.status})`);

  const tokRes = await fetch(`${MAIL_API}/token`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ address, password })
  });
  if (!tokRes.ok) throw new Error(`Auth token failed (${tokRes.status})`);
  const tokJson = await tokRes.json();

  return {
    address,
    password,
    token: tokJson.token,
    createdAt: Date.now()
  };
}

export default {
  command: 'checkmail',
  aliases: ['tempmail', 'mail'],
  category: 'tools',
  description: 'Generate a temporary email address and check incoming mail.',
  usage: 'checkmail [new|inbox]',

  async execute({ sock, m, from, sender, args, prefix }) {
    const sub = (args[0] || '').toLowerCase();
    const key = `${from}:${sender}`;
    const sessions = loadSessions();

    try {
      if (sub === 'new' || !sessions[key]) {
        const account = await createTempAccount();
        sessions[key] = account;
        saveSessions(sessions);

        return sock.sendMessage(
          from,
          {
            text: [
              '*Temporary Email Created*',
              `Email: ${account.address}`,
              '',
              `Check inbox anytime with: ${prefix}checkmail`,
              `Generate a new address with: ${prefix}checkmail new`
            ].join('\n')
          },
          { quoted: m, rawFont: true }
        );
      }

      const session = sessions[key];
      const msgRes = await fetch(`${MAIL_API}/messages`, {
        headers: { Authorization: `Bearer ${session.token}` }
      });

      if (msgRes.status === 401) {
        delete sessions[key];
        saveSessions(sessions);
        return sock.sendMessage(
          from,
          { text: `Session expired. Run ${prefix}checkmail new to create a fresh email.` },
          { quoted: m }
        );
      }
      if (!msgRes.ok) throw new Error(`Inbox fetch failed (${msgRes.status})`);

      const msgJson = await msgRes.json();
      const messages = msgJson?.['hydra:member'] || [];

      if (messages.length === 0) {
        return sock.sendMessage(
          from,
          {
            text: [
              '*Inbox Empty*',
              `Email: ${session.address}`,
              `No messages received yet. Run ${prefix}checkmail again shortly.`
            ].join('\n')
          },
          { quoted: m, rawFont: true }
        );
      }

      const latest = messages.slice(0, 5);
      const formatted = [];
      for (let i = 0; i < latest.length; i += 1) {
        const item = latest[i];
        let intro = item.intro || '';
        if (!intro && item.id) {
          const detailRes = await fetch(`${MAIL_API}/messages/${item.id}`, {
            headers: { Authorization: `Bearer ${session.token}` }
          });
          if (detailRes.ok) {
            const detail = await detailRes.json();
            intro = (detail.text || '').slice(0, 300);
          }
        }
        formatted.push(
          `${i + 1}. From: ${item.from?.address || 'Unknown'}\n   Subject: ${item.subject || '(No subject)'}\n   Message: ${intro || '(No text body)'}`
        );
      }

      return sock.sendMessage(
        from,
        {
          text: [
            `*Inbox (${messages.length})*`,
            `Email: ${session.address}`,
            '',
            ...formatted
          ].join('\n')
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Checkmail error: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
