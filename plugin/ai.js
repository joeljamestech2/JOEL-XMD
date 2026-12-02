import fs from 'fs';
import path from 'path';

const API_URL = 'https://joelxmd.vercel.app/api/ai/gemini';
const HISTORY_FILE = path.resolve(process.cwd(), 'ai_history.json');
const MAX_STORED_TURNS = 20;
const MAX_PROMPT_TURNS = 10;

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

async function askWithHistory(sessionKey, userMessage, persona) {
  const allHistory = readAllHistory();
  const history = Array.isArray(allHistory[sessionKey]) ? allHistory[sessionKey] : [];

  const promptParts = [];
  if (persona) {
    promptParts.push(`System: ${persona}`);
  }
  if (history.length > 0) {
    promptParts.push('Past conversation:');
    for (const item of history.slice(-MAX_PROMPT_TURNS)) {
      const label = item.role === 'user' ? 'User' : 'Assistant';
      promptParts.push(`${label}: ${clipText(item.text, 350)}`);
    }
  }
  promptParts.push(`User: ${userMessage}`);
  if (history.length > 0) {
    promptParts.push('Reply naturally while remembering the past conversation.');
  }

  const query = promptParts.join('\n');
  const res = await fetch(`${API_URL}?text=${encodeURIComponent(query)}`);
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

  return {
    reply,
    historyCount: nextHistory.length
  };
}

export default {
  command: 'ai',
  aliases: ['ask', 'gemini'],
  category: 'ai chat',
  description: 'Ask AI anything with persistent conversation memory.',
  usage: 'ai <prompt|reset|history>',

  async execute({ sock, m, from, sender, text, prefix }) {
    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
      quotedMsg?.conversation ||
      quotedMsg?.extendedTextMessage?.text ||
      quotedMsg?.imageMessage?.caption ||
      '';
    const input = text.trim() || quotedText.trim();

    if (!input) {
      return sock.sendMessage(
        from,
        { text: `Ask a question or reply to a message.\nUsage: ${prefix}ai Explain quantum computing\nClear memory: ${prefix}ai reset` },
        { quoted: m }
      );
    }

    const sessionKey = `ai:${from}:${sender}`;
    const lower = input.toLowerCase();

    if (lower === 'reset' || lower === 'clear') {
      const allHistory = readAllHistory();
      delete allHistory[sessionKey];
      writeAllHistory(allHistory);
      return sock.sendMessage(from, { text: 'AI conversation history cleared.' }, { quoted: m });
    }

    if (lower === 'history') {
      const allHistory = readAllHistory();
      const count = Array.isArray(allHistory[sessionKey]) ? allHistory[sessionKey].length : 0;
      return sock.sendMessage(
        from,
        { text: `Saved messages in your AI memory: ${count}` },
        { quoted: m }
      );
    }

    try {
      const { reply } = await askWithHistory(
        sessionKey,
        input,
        'You are a helpful, concise WhatsApp assistant.'
      );
      return sock.sendMessage(from, { text: reply }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `AI request failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
