import fs from 'node:fs';
import path from 'node:path';

const API_URL = 'https://joelxmd.vercel.app/api/ai/kimi';
const HISTORY_FILE = path.resolve(process.cwd(), 'mchenya_history.json');
const MAX_STORED_TURNS = 30;
const MAX_PROMPT_TURNS = 15;
const COMMAND_NAMES = new Set(['mchenya', 'mchenyaai', 'chenya']);

const BOT_NUMBER = '255788837131';
const CMD_NUMBER = '255788837131';

const SYSTEM_PROMPT = `You are Mchenya, a calm, kind, helpful, and fun AI assistant. Match the user's energy: be playful and fun with fun people, and very kind and supportive to those needing help. You understand and speak fluent, natural Swahili as well as English—if the user writes in Swahili or Sheng/Swahili mix, reply warmly and naturally in Swahili. Remember past conversation turns.`;

function digitsOnly(val) {
  return String(val || '').replace(/\D/g, '');
}

function isSpecialBotNumber(sock, config) {
  const jidDigits = digitsOnly(sock?.user?.id?.split(':')[0] || sock?.user?.id?.split('@')[0] || '');
  const lidDigits = digitsOnly(sock?.user?.lid?.split(':')[0] || sock?.user?.lid?.split('@')[0] || '');
  const cfgBot = digitsOnly(config?.BOT_NUMBER || '');
  const cfgOwner = digitsOnly(config?.OWNER_NUMBER || '');

  // If sock.user has phone digits, require match with BOT_NUMBER; if sock.user only has a LID, check config
  if (jidDigits && jidDigits.length >= 10 && jidDigits.length <= 15 && !sock?.user?.id?.includes('@lid')) {
    return jidDigits === BOT_NUMBER;
  }

  return (
    lidDigits === BOT_NUMBER ||
    cfgBot === BOT_NUMBER ||
    cfgOwner === BOT_NUMBER ||
    jidDigits === BOT_NUMBER
  );
}

function parseBooleanFlag(val, fallback = true) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (['true', '1', 'yes', 'on'].includes(normalized)) return true;
    if (['false', '0', 'no', 'off', ''].includes(normalized)) return false;
  }
  return fallback;
}

function isMchenyaEnabled(config) {
  if (typeof globalThis.__mchenyaEnabled === 'boolean') {
    return globalThis.__mchenyaEnabled;
  }
  const envVal = process.env.MCHENYA;
  if (envVal !== undefined) {
    const parsedEnv = parseBooleanFlag(envVal, true);
    globalThis.__mchenyaEnabled = parsedEnv;
    return parsedEnv;
  }
  if (config && Object.prototype.hasOwnProperty.call(config, 'MCHENYA')) {
    const parsedCfg = parseBooleanFlag(config.MCHENYA, true);
    globalThis.__mchenyaEnabled = parsedCfg;
    return parsedCfg;
  }
  globalThis.__mchenyaEnabled = true;
  return true;
}

function setMchenyaEnabled(config, enabled) {
  const next = Boolean(enabled);
  globalThis.__mchenyaEnabled = next;
  if (config && typeof config === 'object') {
    config.MCHENYA = next;
  }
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
  fs.mkdirSync(path.dirname(HISTORY_FILE), { recursive: true });
  fs.writeFileSync(HISTORY_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function clipText(str, max = 500) {
  const s = String(str ?? '');
  return s.length > max ? `${s.slice(0, max)}...` : s;
}

function extractContextInfo(m) {
  const msg = m?.message || {};
  return (
    msg.extendedTextMessage?.contextInfo ||
    msg.imageMessage?.contextInfo ||
    msg.videoMessage?.contextInfo ||
    msg.documentMessage?.contextInfo ||
    null
  );
}

function extractQuotedText(m) {
  const quotedMsg = extractContextInfo(m)?.quotedMessage;
  return (
    quotedMsg?.conversation ||
    quotedMsg?.extendedTextMessage?.text ||
    quotedMsg?.imageMessage?.caption ||
    quotedMsg?.videoMessage?.caption ||
    ''
  ).trim();
}

function isBotMentionedOrReplied(sock, m, body) {
  const contextInfo = extractContextInfo(m);
  const botDigits = digitsOnly(sock?.user?.id?.split(':')[0] || sock?.user?.id || '');
  const botLidDigits = digitsOnly(sock?.user?.lid?.split(':')[0] || sock?.user?.lid || '');
  const targetNums = new Set([BOT_NUMBER, CMD_NUMBER, botDigits, botLidDigits].filter(Boolean));

  const quotedParticipant = digitsOnly(contextInfo?.participant || '');
  if (quotedParticipant && targetNums.has(quotedParticipant)) {
    return true;
  }

  const mentionedJids = Array.isArray(contextInfo?.mentionedJid) ? contextInfo.mentionedJid : [];
  for (const jid of mentionedJids) {
    const mDigits = digitsOnly(jid);
    if (mDigits && targetNums.has(mDigits)) {
      return true;
    }
  }

  const lower = String(body || '').toLowerCase();
  if (
    lower.includes(BOT_NUMBER) ||
    lower.includes(CMD_NUMBER) ||
    /\b(?:mchenya|chenya)\b/i.test(lower)
  ) {
    return true;
  }

  return false;
}

function isAskingForHelp(body) {
  const text = String(body || '').trim();
  if (!text) return false;

  const helpPattern =
    /\b(help|msaada|nisaidie|naomba msaada|nifanyeje|how do i|how to|can someone help|anybody help|nauliza|swali|tatizo|shida|explain|nieleweshe|nifundishe|please help|pls help|someone help)\b/i;

  return helpPattern.test(text);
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

  if (!res.ok) {
    throw new Error(`API HTTP ${res.status}`);
  }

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

  return String(reply);
}

async function runMchenyaPrompt({ sock, m, from, sender, userPrompt }) {
  const sessionKey = `mchenya:${from}:${sender}`;

  try {
    try {
      await sock.sendPresenceUpdate('composing', from);
    } catch {
      // Ignore presence update errors
    }

    const reply = await askWithHistory(sessionKey, userPrompt);
    return sock.sendMessage(from, { text: reply }, { quoted: m, rawFont: true });
  } catch (err) {
    return sock.sendMessage(
      from,
      { text: `Mchenya AI failed: ${err?.message || 'Unknown error'}` },
      { quoted: m }
    );
  }
}

export default {
  command: 'mchenya',
  aliases: ['mchenyaai', 'chenya'],
  category: 'ai',
  description: 'Special Mchenya AI command exclusively for bot number +255 788 837 131.',
  usage: 'mchenya <on|off|reset|prompt>',
  botNumber: BOT_NUMBER,
  cmdNumber: CMD_NUMBER,

  async execute({ sock, m, from, sender, text = '', prefix = '*', command = '', config }) {
    if (!isSpecialBotNumber(sock, config)) return;

    const rawText = String(text || '').trim();
    const lower = rawText.toLowerCase();
    const isExplicitCommand = COMMAND_NAMES.has(String(command || '').toLowerCase());

    if (lower === 'on' || lower === 'mchenya on' || lower === 'chenya on' || lower === 'washa') {
      setMchenyaEnabled(config, true);
      return sock.sendMessage(
        from,
        {
          text:
            '🤖 *Mchenya AI* is now *ON* (+255 788 837 131).\n' +
            '• *PM:* Replies to everyone who DMs\n' +
            '• *Groups:* Replies when tagged, replied to, or someone asks for help'
        },
        { quoted: m }
      );
    }

    if (lower === 'off' || lower === 'mchenya off' || lower === 'chenya off' || lower === 'zima') {
      setMchenyaEnabled(config, false);
      return sock.sendMessage(
        from,
        { text: '🤖 *Mchenya AI* is now *OFF*.' },
        { quoted: m }
      );
    }

    const enabled = isMchenyaEnabled(config);
    const sessionKey = `mchenya:${from}:${sender}`;

    if (lower === 'reset' || lower === 'clear' || lower === 'futa') {
      const allHistory = readAllHistory();
      delete allHistory[sessionKey];
      writeAllHistory(allHistory);
      return sock.sendMessage(
        from,
        { text: '🧹 *Mchenya AI* conversation memory has been cleared / kumbukumbu imefutwa.' },
        { quoted: m }
      );
    }

    if (!enabled && !isExplicitCommand) {
      return;
    }

    const quotedText = extractQuotedText(m);
    const userPrompt = rawText || quotedText;

    if (!userPrompt) {
      if (!enabled) return;
      return sock.sendMessage(
        from,
        {
          text:
            `🤖 *Mchenya AI Status:* ${enabled ? 'ON' : 'OFF'}\n\n` +
            `Usage:\n` +
            `• ${prefix}chenya on\n` +
            `• ${prefix}chenya off\n` +
            `• ${prefix}chenya reset\n` +
            `• ${prefix}chenya <prompt>\n` +
            `• *PM:* Replies to everyone who DMs\n` +
            `• *Groups:* Replies when @tagged or someone asks for help (English / Swahili)`
        },
        { quoted: m }
      );
    }

    return runMchenyaPrompt({ sock, m, from, sender, userPrompt });
  },

  async onMessage({ sock, m, from, sender, body = '', prefix = '*', isGroup = false, config }) {
    if (!isSpecialBotNumber(sock, config)) return false;
    if (!isMchenyaEnabled(config)) return false;

    const trimmed = String(body || '').trim();
    if (!trimmed) return false;

    if (prefix && trimmed.startsWith(prefix)) return false;

    // In groups: only reply when tagged/replied/called or someone asks for help
    // In PM (!isGroup): reply to everyone who DMs the bot
    if (isGroup) {
      const triggered = isBotMentionedOrReplied(sock, m, trimmed) || isAskingForHelp(trimmed);
      if (!triggered) return false;
    }

    const userPrompt = trimmed || extractQuotedText(m);
    if (!userPrompt) return false;

    await runMchenyaPrompt({ sock, m, from, sender, userPrompt });
    return true;
  }
};
