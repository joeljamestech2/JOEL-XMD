import fs from 'fs';
import path from 'path';

const API_URL = 'https://joelxmd.vercel.app/api/ai/kimi';
const HISTORY_FILE = path.resolve(process.cwd(), 'mchenya_history.json');
const MAX_STORED_TURNS = 30;
const MAX_PROMPT_TURNS = 15;

if (globalThis.__mchenyaEnabled == null) {
  globalThis.__mchenyaEnabled = true;
}

const SYSTEM_PROMPT = `You are Mchenya, a calm, kind, helpful, and fun AI assistant. Match the user's energy: be playful and fun with fun people, and very kind and supportive to those needing help. Remember past conversation turns.`;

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

async function askWithHistory(sessionKey, userMessage) {
  const allHistory = readAllHistory();
  const history = Array.isArray(allHistory[sessionKey]) ? allHistory[sessionKey] : [];

  const promptParts = [SYSTEM_PROMPT];
  if (history.length > 0) {
    promptParts.push('Past conversation:');
    for (const item of history.slice(-MAX_PROMPT_TURNS)) {
      const label = item.role === 'user' ? 'User' : 'Mchenya';
      promptParts.push(`${label}: ${clipText(item.text, 400)}`);
    }
  }
  promptParts.push(`User: ${userMessage}`);

  const res = await fetch(`${API_URL}?text=${encodeURIComponent(promptParts.join('\n'))}`, {
    headers: { 'User-Agent': 'JOEL-XMD/1.0' },
    signal: AbortSignal.timeout(20000)
  });
  if (!res.ok) throw new Error(`API HTTP ${res.status}`);
  const json = await res.json();

  const reply = json?.result?.data?.result || json?.result?.response || json?.text;
  if (!reply) {
    throw new Error('Invalid response structure from Mchenya AI API');
  }

  const nextHistory = [
    ...history,
    { role: 'user', text: clipText(userMessage, 800), ts: Date.now() },
    { role: 'mchenya', text: clipText(reply, 1000), ts: Date.now() }
  ].slice(-MAX_STORED_TURNS);

  allHistory[sessionKey] = nextHistory;
  writeAllHistory(allHistory);

  return reply;
}

export default {
  command: 'mchenya',
  aliases: ['mchenyaai', 'chenya'],
  category: 'ai',
  description: 'Mchenya AI assistant with persistent conversation memory and auto-reply support.',
  usage: 'mchenya <on|off|reset|prompt>',

  async execute({ sock, m, from, sender, text, prefix, command }) {
    const trimmed = text.trim().toLowerCase();

    // Handle configuration toggles via .mchenya on / .mchenya off / conf mchenya on / etc.
    if (trimmed === 'on' || trimmed === 'mchenya on') {
      globalThis.__mchenyaEnabled = true;
      return sock.sendMessage(from, { text: '🤖 *Mchenya AI* is now *ON* and remembering conversations.' }, { quoted: m });
    }
    if (trimmed === 'off' || trimmed === 'mchenya off') {
      globalThis.__mchenyaEnabled = false;
      return sock.sendMessage(from, { text: '🤖 *Mchenya AI* is now *OFF*.' }, { quoted: m });
    }

    const sessionKey = `mchenya:${from}:${sender}`;

    if (trimmed === 'reset' || trimmed === 'clear') {
      const allHistory = readAllHistory();
      delete allHistory[sessionKey];
      writeAllHistory(allHistory);
      return sock.sendMessage(from, { text: '🧹 *Mchenya AI* conversation memory has been cleared.' }, { quoted: m });
    }

    // If Mchenya is OFF, only respond if explicitly invoked with command prefix
    if (!globalThis.__mchenyaEnabled && command !== 'mchenya' && command !== 'mchenyaai' && command !== 'chenya') {
      return;
    }

    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
      quotedMsg?.conversation ||
      quotedMsg?.extendedTextMessage?.text ||
      '';
    const userPrompt = text.trim() || quotedText.trim();

    if (!userPrompt) {
      if (!globalThis.__mchenyaEnabled) return;
      return sock.sendMessage(
        from,
        { text: `🤖 *Mchenya AI Status:* ${globalThis.__mchenyaEnabled ? 'ON' : 'OFF'}\n\nUsage:\n• ${prefix}mchenya on\n• ${prefix}mchenya off\n• ${prefix}mchenya reset\n• ${prefix}mchenya <prompt>` },
        { quoted: m }
      );
    }

    try {
      const reply = await askWithHistory(sessionKey, userPrompt);
      return sock.sendMessage(from, { text: String(reply) }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Mchenya AI failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
