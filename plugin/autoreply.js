import fs from 'fs';
import path from 'path';

const API_URL = 'https://joelxmd.vercel.app/api/ai/gemini';
const STATE_FILE = path.resolve(process.cwd(), 'autoreply.json');
const HISTORY_FILE = path.resolve(process.cwd(), 'ai_history.json');
const MAX_STORED_TURNS = 20;
const MAX_PROMPT_TURNS = 10;
const attachedSockets = new WeakSet();

function loadState() {
  try {
    if (!fs.existsSync(STATE_FILE)) {
      return { globalMode: 'off', chats: [] };
    }
    const parsed = JSON.parse(fs.readFileSync(STATE_FILE, 'utf8'));
    return {
      globalMode: ['off', 'dm', 'all'].includes(parsed.globalMode) ? parsed.globalMode : 'off',
      chats: Array.isArray(parsed.chats) ? parsed.chats : []
    };
  } catch {
    return { globalMode: 'off', chats: [] };
  }
}

function saveState(state) {
  fs.writeFileSync(STATE_FILE, JSON.stringify(state, null, 2), 'utf8');
}

function readAllHistory() {
  try {
    if (!fs.existsSync(HISTORY_FILE)) return {};
    const parsed = JSON.parse(fs.readFileSync(HISTORY_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAllHistory(data) {
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function clipText(str, max = 500) {
  return str.length > max ? `${str.slice(0, max)}...` : str;
}

async function askAutoReplyWithHistory(remoteJid, userMessage, botName) {
  const sessionKey = `autoreply:${remoteJid}`;
  const allHistory = readAllHistory();
  const history = Array.isArray(allHistory[sessionKey]) ? allHistory[sessionKey] : [];

  const promptParts = [
    `System: You are ${botName} replying automatically on WhatsApp. Remember past messages and reply briefly and naturally.`
  ];
  if (history.length > 0) {
    promptParts.push('Past conversation:');
    for (const item of history.slice(-MAX_PROMPT_TURNS)) {
      const label = item.role === 'user' ? 'User' : 'Assistant';
      promptParts.push(`${label}: ${clipText(item.text, 350)}`);
    }
  }
  promptParts.push(`User: ${userMessage}`);

  const res = await fetch(`${API_URL}?text=${encodeURIComponent(promptParts.join('\n'))}`);
  if (!res.ok) {
    throw new Error(`API HTTP ${res.status}`);
  }

  const json = await res.json();
  const reply = json?.result?.data?.response?.trim();
  if (!json?.status || !json?.result?.success || !reply) {
    throw new Error('Unexpected response from AI API.');
  }

  const nextHistory = [
    ...history,
    { role: 'user', text: clipText(userMessage, 800), ts: Date.now() },
    { role: 'assistant', text: clipText(reply, 1000), ts: Date.now() }
  ].slice(-MAX_STORED_TURNS);

  allHistory[sessionKey] = nextHistory;
  writeAllHistory(allHistory);

  return reply;
}

function ensureAutoReplyListener(sock, config) {
  if (attachedSockets.has(sock)) return;
  attachedSockets.add(sock);

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const msg = messages?.[0];
    if (!msg || !msg.message || msg.key.fromMe || msg.key.remoteJid === 'status@broadcast') {
      return;
    }

    const remoteJid = msg.key.remoteJid;
    const body =
      msg.message.conversation ||
      msg.message.extendedTextMessage?.text ||
      msg.message.imageMessage?.caption ||
      '';

    if (!body.trim() || body.startsWith(config.PREFIX)) return;

    const state = loadState();
    const isGroupChat = remoteJid.endsWith('@g.us');
    const isEnabledForChat =
      state.chats.includes(remoteJid) ||
      state.globalMode === 'all' ||
      (state.globalMode === 'dm' && !isGroupChat);

    if (!isEnabledForChat) return;

    try {
      const reply = await askAutoReplyWithHistory(remoteJid, body.trim(), config.BOT_NAME);
      if (reply) {
        await sock.sendMessage(remoteJid, { text: reply }, { quoted: msg });
      }
    } catch {
      // Ignore transient AI auto-reply failures
    }
  });
}

export default {
  command: 'autoreply',
  aliases: ['autoai'],
  category: 'ai chat',
  description: 'Toggle AI auto-reply with persistent per-chat conversation history.',
  usage: 'autoreply <on|off|dm|all|reset|status>',

  async execute({ sock, m, from, args, isOwner, config, prefix }) {
    ensureAutoReplyListener(sock, config);

    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const option = (args[0] || '').toLowerCase();
    const state = loadState();

    if (!option || option === 'status') {
      const chatActive = state.chats.includes(from);
      return sock.sendMessage(
        from,
        {
          text: [
            '*AI Auto-Reply Status*',
            `This Chat: ${chatActive ? 'ON' : 'OFF'}`,
            `Global Mode: ${state.globalMode.toUpperCase()}`,
            `Saved Chats: ${state.chats.length}`,
            '',
            `Usage: ${prefix}autoreply on | off | dm | all | reset`
          ].join('\n')
        },
        { quoted: m }
      );
    }

    if (option === 'reset' || option === 'clear') {
      const allHistory = readAllHistory();
      delete allHistory[`autoreply:${from}`];
      writeAllHistory(allHistory);
      return sock.sendMessage(from, { text: 'Auto-reply history cleared for this chat.' }, { quoted: m });
    }

    if (option === 'on') {
      if (!state.chats.includes(from)) {
        state.chats.push(from);
        saveState(state);
      }
      return sock.sendMessage(from, { text: 'AI auto-reply enabled for this chat.' }, { quoted: m });
    }

    if (option === 'off') {
      state.chats = state.chats.filter((jid) => jid !== from);
      if (state.globalMode !== 'off' && args[1]?.toLowerCase() === 'global') {
        state.globalMode = 'off';
      }
      saveState(state);
      return sock.sendMessage(
        from,
        { text: 'AI auto-reply disabled for this chat. Use "autoreply off global" to disable globally.' },
        { quoted: m }
      );
    }

    if (option === 'dm' || option === 'all') {
      state.globalMode = option;
      saveState(state);
      return sock.sendMessage(
        from,
        { text: `Global AI auto-reply mode set to *${option.toUpperCase()}*.` },
        { quoted: m }
      );
    }

    return sock.sendMessage(
      from,
      { text: `Invalid option "${option}". Use: on, off, dm, all, reset, or status.` },
      { quoted: m }
    );
  }
};
