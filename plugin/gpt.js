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

export default {
  command: 'gpt',
  aliases: ['chatgpt', 'openai'],
  category: 'ai chat',
  description: 'Get fast answers and coding help with persistent conversation history.',
  usage: 'gpt <prompt|reset>',

  async execute({ sock, m, from, sender, text, prefix }) {
    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
      quotedMsg?.conversation ||
      quotedMsg?.extendedTextMessage?.text ||
      '';
    const input = text.trim() || quotedText.trim();

    if (!input) {
      return sock.sendMessage(
        from,
        { text: `Provide a prompt or reply to a message.\nUsage: ${prefix}gpt Write a Node.js debounce function\nClear memory: ${prefix}gpt reset` },
        { quoted: m }
      );
    }

    const sessionKey = `gpt:${from}:${sender}`;
    const lower = input.toLowerCase();

    if (lower === 'reset' || lower === 'clear') {
      const allHistory = readAllHistory();
      delete allHistory[sessionKey];
      writeAllHistory(allHistory);
      return sock.sendMessage(from, { text: 'GPT conversation history cleared.' }, { quoted: m });
    }

    try {
      const reply = await askWithHistory(
        sessionKey,
        input,
        'Provide clear, accurate, direct answers formatted cleanly for WhatsApp messaging.'
      );
      return sock.sendMessage(from, { text: reply }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `GPT request failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
