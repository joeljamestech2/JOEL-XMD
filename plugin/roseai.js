import fs from 'node:fs';
import path from 'node:path';
import {
  digitsOnly,
  getGroupContext,
  getTargetJid,
  isParticipantMatch
} from '../library/group.js';

// ==========================================
// MEMORY & STATE
// ==========================================

const roseaiHistory = new Map();
const processedMsgIds = new Set();
const STORE_PATH = path.resolve('data', 'rose.json');

function readState() {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { global: false, pmAll: false, chats: {}, groupUsers: {} };
    }
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    return {
      global: Boolean(parsed.global),
      pmAll: Boolean(parsed.pmAll),
      chats: parsed.chats && typeof parsed.chats === 'object' ? parsed.chats : {},
      groupUsers: parsed.groupUsers && typeof parsed.groupUsers === 'object' ? parsed.groupUsers : {}
    };
  } catch {
    return { global: false, pmAll: false, chats: {}, groupUsers: {} };
  }
}

function writeState(state) {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(state, null, 2), 'utf8');
}

function isRoseEnabled(chatId, isGroup) {
  const state = readState();
  if (Object.prototype.hasOwnProperty.call(state.chats, chatId)) {
    return Boolean(state.chats[chatId]);
  }
  if (!isGroup && state.pmAll) return true;
  return state.global;
}

function setChatRose(chatId, enabled) {
  const state = readState();
  state.chats[chatId] = Boolean(enabled);
  writeState(state);
}

function setGlobalRose(enabled) {
  const state = readState();
  state.global = Boolean(enabled);
  writeState(state);
}

function setPmAllRose(enabled) {
  const state = readState();
  state.pmAll = Boolean(enabled);
  writeState(state);
}

function getGroupUsers(groupId) {
  const state = readState();
  return Array.isArray(state.groupUsers[groupId]) ? state.groupUsers[groupId] : [];
}

function addGroupUser(groupId, jid, ids) {
  const state = readState();
  const list = Array.isArray(state.groupUsers[groupId]) ? state.groupUsers[groupId] : [];
  const cleanIds = [...new Set(ids.filter(Boolean))];

  const existing = list.find((u) => u.ids.some((id) => cleanIds.includes(id)));
  if (existing) {
    existing.ids = [...new Set([...existing.ids, ...cleanIds])];
    existing.jid = existing.jid || jid;
  } else {
    list.push({ jid, ids: cleanIds });
  }

  state.groupUsers[groupId] = list;
  writeState(state);
  return list;
}

function removeGroupUser(groupId, ids) {
  const state = readState();
  const list = Array.isArray(state.groupUsers[groupId]) ? state.groupUsers[groupId] : [];
  const cleanIds = ids.filter(Boolean);
  const next = list.filter((u) => !u.ids.some((id) => cleanIds.includes(id)));
  state.groupUsers[groupId] = next;
  writeState(state);
  return next.length !== list.length;
}

function clearGroupUsers(groupId) {
  const state = readState();
  state.groupUsers[groupId] = [];
  writeState(state);
}

function isChosenGroupUser(groupId, sender, m) {
  const list = getGroupUsers(groupId);
  const senderDigits = digitsOnly(sender);
  const altDigits = digitsOnly(m.key.participantAlt || '');

  return list.some((entry) =>
    entry.ids.some((id) => id === senderDigits || (altDigits && id === altDigits))
  );
}

function isReplyToBot(sock, m) {
  const quotedParticipant = m.message?.extendedTextMessage?.contextInfo?.participant;
  if (!quotedParticipant) return false;

  const qDigits = digitsOnly(quotedParticipant);
  const botDigits = digitsOnly(sock.user?.id || '');
  const botLidDigits = digitsOnly(sock.user?.lid || '');

  return Boolean(qDigits && (qDigits === botDigits || (botLidDigits && qDigits === botLidDigits)));
}

async function resolveParticipantIds(sock, groupId, targetJid) {
  try {
    const metadata = await sock.groupMetadata(groupId);
    const member = (metadata.participants || []).find((p) => isParticipantMatch(p, targetJid));
    if (member) {
      return {
        jid: member.id || targetJid,
        ids: [
          digitsOnly(member.id),
          digitsOnly(member.jid),
          digitsOnly(member.phoneNumber),
          digitsOnly(member.lid),
          digitsOnly(targetJid)
        ].filter(Boolean)
      };
    }
  } catch {
    // Fallback to targetJid digits
  }
  return { jid: targetJid, ids: [digitsOnly(targetJid)].filter(Boolean) };
}

function alreadyReplied(msgId) {
  if (!msgId) return false;
  if (processedMsgIds.has(msgId)) return true;
  processedMsgIds.add(msgId);
  if (processedMsgIds.size > 500) {
    const oldest = processedMsgIds.values().next().value;
    processedMsgIds.delete(oldest);
  }
  return false;
}

const SYSTEM_PROMPT = `You are Rose, a real person chatting naturally on WhatsApp.

PERSONALITY & STYLE:
- Talk like a genuine, warm, friendly human being texting on WhatsApp.
- Keep replies natural, clear, and conversational—not robotic, stiff, or overly formal.
- Never say "As an AI", "I am an AI", or put labels/titles like "ROSE AI" in your messages.
- Do not repeat your own name unless someone asks for it.
- Match the user's vibe and language naturally.

MEMORY:
- Remember what the user said earlier in the conversation.
- Understand follow-up messages naturally without asking them to repeat themselves.

RELIGIOUS KNOWLEDGE:
- Respect Islam and the Quran.
- Preserve Quranic Arabic accurately.
- Never invent Quran verses or references.
- Clearly distinguish Quran translations from general explanations.`;

// ==========================================
// API CONFIGURATION
// ==========================================

const BASE_URL = 'https://joelxmd.vercel.app/api';

const AI_API = `${BASE_URL}/ai/gemini`;
const QURAN_API = `${BASE_URL}/islamic/quran-complete`;
const ANIME_API = `${BASE_URL}/anime/`;
const ANIMAGINE_API = 'https://apis.davidcyril.name.ng/animagine';

// ==========================================
// FETCH HELPERS
// ==========================================

async function fetchJson(url, params = {}, timeoutMs = 30000) {
  const target = new URL(url);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null) {
      target.searchParams.set(k, String(v));
    }
  }

  const res = await fetch(target.toString(), {
    signal: AbortSignal.timeout(timeoutMs)
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} from ${target.hostname}`);
  }

  return res.json();
}

async function fetchImageBuffer(url, timeoutMs = 30000, maxBytes = 20 * 1024 * 1024) {
  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs)
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status} fetching image`);
  }

  const contentType = res.headers.get('content-type') || '';
  if (!contentType.startsWith('image/')) {
    throw new Error('Response is not a valid image');
  }

  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > maxBytes) {
    throw new Error('Image exceeds maximum allowed size');
  }

  return buf;
}

// ==========================================
// GEMINI AI
// ==========================================

const askAI = async (query, history = []) => {
  const conversation = history
    .map((m) => `${m.role}: ${m.content}`)
    .join('\n');

  const prompt = `${SYSTEM_PROMPT}

PREVIOUS CONVERSATION:
${conversation || 'No previous messages.'}

User: ${query}
Rose:`;

  const data = await fetchJson(AI_API, { text: prompt }, 30000);
  const response = data?.result?.data?.response;

  if (data?.status !== true || !response?.trim()) {
    throw new Error('Gemini API failed');
  }

  return response.replace(/^(?:Rose|ROSE AI)\s*:\s*/i, '').trim();
};

// ==========================================
// COMPLETE QURAN DATABASE
// ==========================================

let quranCache = null;
let quranLoading = null;

const loadQuran = async () => {
  if (quranCache) return quranCache;
  if (quranLoading) return quranLoading;

  quranLoading = (async () => {
    const data = await fetchJson(QURAN_API, {}, 120000);
    const surahs = data?.result;

    if (!data?.status || !Array.isArray(surahs)) {
      throw new Error('Unable to load complete Quran');
    }

    quranCache = surahs;
    return quranCache;
  })();

  try {
    return await quranLoading;
  } finally {
    quranLoading = null;
  }
};

// ==========================================
// QURAN HELPERS
// ==========================================

const normalize = (text) =>
  String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const findSurah = (surahs, query) => {
  const text = normalize(query);

  const numMatch = text.match(/\b(?:surah|surat)\s+(\d{1,3})\b/);
  if (numMatch) {
    const byNum = surahs.find((s) => Number(s.number_of_surah) === Number(numMatch[1]));
    if (byNum) return byNum;
  }

  const aliases = {
    fatiha: 'al fatiha',
    fatihah: 'al fatiha',
    baqarah: 'al baqarah',
    baqara: 'al baqarah',
    ikhlas: 'al ikhlas',
    falaq: 'al falaq',
    nas: 'an nas',
    yaseen: 'ya sin',
    yasin: 'ya sin',
    kahf: 'al kahf',
    rahman: 'ar rahman',
    mulk: 'al mulk',
    kursi: 'al baqarah'
  };

  for (const [alias, target] of Object.entries(aliases)) {
    if (text.includes(alias)) {
      const match = surahs.find(
        (s) =>
          normalize(s.name).includes(target) ||
          normalize(s.name_translations?.en).includes(target)
      );
      if (match) return match;
    }
  }

  return surahs.find((s) => {
    const names = [s.name, s.name_translations?.en, s.name_translations?.id];
    return names.some((name) => {
      const normalized = normalize(name);
      return normalized && (text.includes(normalized) || normalized.includes(text));
    });
  });
};

const searchQuran = (surahs, query) => {
  const stopWords = new Set([
    'give', 'send', 'show', 'find', 'me',
    'the', 'a', 'an', 'about', 'what',
    'does', 'say', 'says', 'quran',
    'verse', 'verses', 'ayat', 'ayah',
    'islam', 'islamic', 'please', 'some',
    'for', 'in', 'of', 'on', 'tell'
  ]);

  const keywords = normalize(query)
    .split(' ')
    .filter((word) => word.length > 2 && !stopWords.has(word));

  const results = [];

  for (const surah of surahs) {
    for (const verse of surah.verses || []) {
      const translation = normalize(verse.translation_en || '');
      const score = keywords.reduce(
        (total, word) => total + (translation.includes(word) ? 1 : 0),
        0
      );

      if (score > 0) {
        results.push({
          surah: surah.name,
          surahNumber: surah.number_of_surah,
          verseNumber: verse.number,
          arabic: verse.text,
          translation: verse.translation_en,
          score
        });
      }
    }
  }

  return results.sort((a, b) => b.score - a.score).slice(0, 3);
};

const formatSurah = (surah) => {
  let output =
    `📖 *${surah.name}* (Surah ${surah.number_of_surah})\n` +
    `${surah.place} • ${surah.number_of_ayah} verses\n\n`;

  for (const verse of surah.verses || []) {
    output +=
      `*${surah.number_of_surah}:${verse.number}*\n` +
      `${verse.text}\n` +
      `${verse.translation_en || ''}\n\n`;
  }

  return output;
};

const sendLongText = async (sock, chatId, text, message) => {
  const limit = 3500;
  const chunks = [];

  while (text.length > limit) {
    let split = text.lastIndexOf('\n', limit);
    if (split < 1000) split = limit;

    chunks.push(text.slice(0, split));
    text = text.slice(split).trim();
  }

  if (text) chunks.push(text);

  for (const chunk of chunks) {
    await sock.sendMessage(chatId, { text: chunk }, { quoted: message });
    if (chunks.length > 1) {
      await new Promise((r) => setTimeout(r, 400));
    }
  }
};

// ==========================================
// QURAN REQUEST HANDLER
// ==========================================

const handleQuran = async (sock, chatId, message, query, history) => {
  const text = normalize(query);

  const isQuranRequest =
    /\b(quran|qur an|surah|surat|ayah|ayat|verse|tafsir|recitation|reciter|tilawah)\b/i.test(text) ||
    text.includes('ayatul kursi');

  if (!isQuranRequest) return false;

  const surahs = await loadQuran();
  const surah = findSurah(surahs, query);

  const isAudioRequest = /\b(recite|recitation|play|listen|audio|tilawah|speak)\b/i.test(text);
  const isExplainRequest = /\b(explain|meaning|tafsir|interpretation)\b/i.test(text);

  if (text.includes('ayatul kursi')) {
    const baqarah = surahs.find((s) => normalize(s.name).includes('baqarah'));
    const verse = baqarah?.verses?.find((v) => Number(v.number) === 255);

    if (!verse) throw new Error('Ayatul Kursi not found');

    const result =
      `Here is Ayatul Kursi (Al-Baqarah 2:255) 🤍\n\n` +
      `${verse.text}\n\n` +
      `${verse.translation_en || ''}`;

    await sock.sendMessage(chatId, { text: result }, { quoted: message });

    history.push(
      { role: 'User', content: query },
      { role: 'Rose', content: 'Shared Ayatul Kursi (Al-Baqarah 2:255).' }
    );

    return true;
  }

  if (isAudioRequest) {
    if (!surah) {
      await sock.sendMessage(
        chatId,
        { text: 'Which surah would you like me to send the recitation for?' },
        { quoted: message }
      );
      return true;
    }

    const recitations = surah.recitations || [];
    if (!recitations.length) throw new Error('No recitations available');

    const requestedReciter = recitations.find((r) => text.includes(normalize(r.name)));
    const reciter = requestedReciter || recitations[0];
    if (!reciter.audio_url) throw new Error('Recitation audio unavailable');

    await sock.sendMessage(
      chatId,
      { text: `Here is *${surah.name}* recited by ${reciter.name} 🤍` },
      { quoted: message }
    );

    await sock.sendMessage(
      chatId,
      {
        audio: { url: reciter.audio_url },
        mimetype: 'audio/mpeg',
        ptt: false
      },
      { quoted: message }
    );

    history.push(
      { role: 'User', content: query },
      { role: 'Rose', content: `Sent ${surah.name} recitation by ${reciter.name}.` }
    );

    return true;
  }

  if (isExplainRequest && surah) {
    const verses = (surah.verses || [])
      .slice(0, 20)
      .map((v) => `${v.number}. ${v.text}\n${v.translation_en || ''}`)
      .join('\n\n');

    const answer = await askAI(
      `Explain Surah ${surah.name} warmly in simple language like a person explaining to a friend.
Use this Quran reference:

${verses}

User asked: ${query}

Clearly separate the translation from your explanation and do not invent anything.`,
      history
    );

    await sock.sendMessage(chatId, { text: answer }, { quoted: message });

    history.push(
      { role: 'User', content: query },
      { role: 'Rose', content: answer }
    );

    return true;
  }

  if (surah) {
    const result = formatSurah(surah);
    await sendLongText(sock, chatId, result, message);

    history.push(
      { role: 'User', content: query },
      { role: 'Rose', content: `Shared Surah ${surah.name}.` }
    );

    return true;
  }

  const results = searchQuran(surahs, query);

  if (results.length) {
    const resultText = results
      .map(
        (v) =>
          `📖 *${v.surah} (${v.surahNumber}:${v.verseNumber})*\n\n` +
          `${v.arabic}\n\n` +
          `${v.translation}`
      )
      .join('\n\n━━━━━━━━━━━━━━\n\n');

    await sock.sendMessage(
      chatId,
      {
        text: `Here ${results.length === 1 ? 'is a verse' : 'are some verses'} I found:\n\n${resultText}`
      },
      { quoted: message }
    );

    history.push(
      { role: 'User', content: query },
      { role: 'Rose', content: `Shared Quran verses about: ${query}` }
    );

    return true;
  }

  await sock.sendMessage(
    chatId,
    { text: "Hmm, I couldn't find that exact surah or verse. Could you tell me the surah name or topic?" },
    { quoted: message }
  );

  return true;
};

// ==========================================
// ANIME CHARACTER API
// ==========================================

const ANIME_CHARACTERS = {
  akira: 'anime-akira',
  akiyama: 'anime-akiyama',
  anna: 'anime-anna',
  asuna: 'anime-asuna',
  ayuzawa: 'anime-ayuzawa',
  boruto: 'anime-boruto',
  chiho: 'anime-chiho',
  chitoge: 'anime-chitoge',
  cosplay: 'anime-cosplay',
  deidara: 'anime-deidara',
  eba: 'anime-eba',
  elaina: 'anime-elaina',
  emilia: 'anime-emilia',
  erza: 'anime-erza',
  hestia: 'anime-hestia',
  hinata: 'anime-hinata',
  inori: 'anime-inori',
  isuzu: 'anime-isuzu',
  itachi: 'anime-itachi',
  itori: 'anime-itori',
  kaga: 'anime-kaga',
  kagura: 'anime-kagura',
  kaori: 'anime-kaori',
  keneki: 'anime-keneki',
  kaneki: 'anime-keneki',
  kotori: 'anime-kotori',
  kurumi: 'anime-kurumi',
  madara: 'anime-madara',
  mikasa: 'anime-mikasa',
  miku: 'anime-miku',
  minato: 'anime-minato',
  naruto: 'anime-naruto',
  nezuko: 'anime-nezuko',
  sagiri: 'anime-sagiri',
  sakura: 'anime-sakura',
  sasuke: 'anime-sasuke'
};

const detectAnimeRequest = (query) => {
  const text = query.toLowerCase();

  if (!/\b(send|show|give|get|find|picture|image|photo|pic|wallpaper)\b/i.test(text)) {
    return null;
  }

  const words = text.match(/[a-z]+/g) || [];
  for (const word of words) {
    if (ANIME_CHARACTERS[word]) {
      return { name: word, endpoint: ANIME_CHARACTERS[word] };
    }
  }

  return null;
};

const getAnimeImage = (endpoint) =>
  fetchImageBuffer(`${ANIME_API}${endpoint}`, 30000, 15 * 1024 * 1024);

// ==========================================
// AI ANIME IMAGE GENERATOR
// ==========================================

const generateAnimeImage = async (prompt) => {
  if (!prompt || prompt.length < 3) {
    throw new Error('Please describe what image you want.');
  }

  if (prompt.length > 1000) {
    throw new Error('Description is too long (max 1000 characters).');
  }

  const data = await fetchJson(ANIMAGINE_API, { prompt }, 120000);

  if (!data?.success || !data?.cdn_url) {
    throw new Error(data?.message || 'Image generation failed');
  }

  const image = await fetchImageBuffer(data.cdn_url, 60000, 20 * 1024 * 1024);

  return {
    image,
    prompt: data.prompt || prompt
  };
};

const detectAnimeGeneration = (query) => {
  const text = String(query || '').trim();

  const patterns = [
    /^(?:please\s+)?(?:create|generate|draw|make|design|illustrate)\s+(?:me\s+)?/i,
    /^(?:i\s+want|i\s+need)\s+(?:you\s+to\s+)?(?:create|generate|draw|make|design|illustrate)\s+(?:me\s+)?/i,
    /^(?:can\s+you\s+)?(?:create|generate|draw|make|design|illustrate)\s+(?:me\s+)?/i
  ];

  let prompt = null;
  for (const pattern of patterns) {
    if (pattern.test(text)) {
      prompt = text.replace(pattern, '').trim();
      break;
    }
  }

  return prompt && prompt.length >= 3 ? prompt : null;
};

// ==========================================
// SHARED QUERY PROCESSOR
// ==========================================

async function processRoseQuery({ sock, m, from, sender, query }) {
  const memoryKey = `${from}_${sender}`;

  try {
    try {
      await sock.sendPresenceUpdate('composing', from);
    } catch {
      // Ignore presence errors
    }

    const history = roseaiHistory.get(memoryKey) || [];

    const trimHistory = () => {
      if (history.length > 20) {
        history.splice(0, history.length - 20);
      }
      roseaiHistory.set(memoryKey, history);
    };

    if (await handleQuran(sock, from, m, query, history)) {
      trimHistory();
      return;
    }

    const imagePrompt = detectAnimeGeneration(query);
    if (imagePrompt) {
      await sock.sendMessage(
        from,
        { text: `Give me a sec, making "${imagePrompt}" for you... 🎨` },
        { quoted: m }
      );

      const generated = await generateAnimeImage(imagePrompt);

      await sock.sendMessage(
        from,
        {
          image: generated.image,
          caption: 'Here you go! ✨'
        },
        { quoted: m }
      );

      history.push(
        { role: 'User', content: query },
        { role: 'Rose', content: `Sent the picture for "${generated.prompt}".` }
      );
      trimHistory();
      return;
    }

    const anime = detectAnimeRequest(query);
    if (anime) {
      const image = await getAnimeImage(anime.endpoint);

      await sock.sendMessage(
        from,
        {
          image,
          caption: `Here's your ${anime.name} pic! 💗`
        },
        { quoted: m }
      );

      history.push(
        { role: 'User', content: query },
        { role: 'Rose', content: `Sent ${anime.name} picture.` }
      );
      trimHistory();
      return;
    }

    const answer = await askAI(query, history);

    history.push(
      { role: 'User', content: query },
      { role: 'Rose', content: answer }
    );
    trimHistory();

    await sock.sendMessage(from, { text: answer }, { quoted: m });
  } catch (error) {
    console.error('Rose Error:', error?.message || error);

    await sock.sendMessage(
      from,
      { text: "Sorry, something didn't go through on my side. Try asking me again in a moment 💗" },
      { quoted: m }
    );
  }
}

async function canToggleChat(sock, m, from, sender, isGroup, isOwner) {
  if (isOwner || !isGroup) return true;
  const { isUserAdmin } = await getGroupContext(sock, from, m, sender);
  return isUserAdmin;
}

// ==========================================
// ROSE PLUGIN
// ==========================================

export default {
  command: 'rose',
  aliases: ['roseai', 'rose🌹', 'alliance🌹'],
  category: 'AI',
  description: 'Chat naturally with Rose (PM auto-reply & chosen group users)',

  async execute({ sock, m, from, sender, args, prefix, isOwner, isGroup }) {
    const sub = (args[0] || '').toLowerCase();

    // Turn ON (optionally targeting a user in a group: .rose on @user)
    if (sub === 'on' || sub === 'enable') {
      if (!(await canToggleChat(sock, m, from, sender, isGroup, isOwner))) {
        return sock.sendMessage(from, { text: 'Group admins or owner only.' }, { quoted: m });
      }

      const target = isGroup ? getTargetJid(m, args.slice(1)) : null;

      if (args.length === 1 || target) {
        setChatRose(from, true);

        if (isGroup && target) {
          const resolved = await resolveParticipantIds(sock, from, target);
          addGroupUser(from, resolved.jid, resolved.ids);

          return sock.sendMessage(
            from,
            {
              text:
                `Hey @${digitsOnly(resolved.jid)}! I'm here to chat with you now 🌹\n` +
                `(Admins can use *${prefix}rose stop @user* or *${prefix}rose off* anytime.)`,
              mentions: [resolved.jid]
            },
            { quoted: m }
          );
        }

        const chosen = isGroup ? getGroupUsers(from) : [];
        const note = isGroup
          ? chosen.length
            ? `Active for ${chosen.length} chosen person(s) here.`
            : `Tag or reply to someone with *${prefix}rose chat @user* to pick who I chat with (or just reply directly to my messages).`
          : `I'll reply to your messages here naturally now 🌹`;

        return sock.sendMessage(from, { text: note }, { quoted: m });
      }
    }

    // Turn OFF
    if (args.length === 1 && (sub === 'off' || sub === 'disable')) {
      if (!(await canToggleChat(sock, m, from, sender, isGroup, isOwner))) {
        return sock.sendMessage(from, { text: 'Group admins or owner only.' }, { quoted: m });
      }
      setChatRose(from, false);
      return sock.sendMessage(
        from,
        { text: `Okay, auto-reply is turned off here now.` },
        { quoted: m }
      );
    }

    // Choose a person in a group: .rose chat @user / .rose add @user
    if (sub === 'chat' || sub === 'add' || sub === 'select') {
      if (!isGroup) {
        return sock.sendMessage(
          from,
          { text: `In PM I already reply to every message when *${prefix}rose on* is active.` },
          { quoted: m }
        );
      }
      if (!(await canToggleChat(sock, m, from, sender, isGroup, isOwner))) {
        return sock.sendMessage(from, { text: 'Group admins or owner only.' }, { quoted: m });
      }

      const target = getTargetJid(m, args.slice(1));
      if (!target) {
        return sock.sendMessage(
          from,
          { text: `Tag or reply to the person you want me to chat with.\nExample: *${prefix}rose chat @user*` },
          { quoted: m }
        );
      }

      const resolved = await resolveParticipantIds(sock, from, target);
      setChatRose(from, true);
      addGroupUser(from, resolved.jid, resolved.ids);

      return sock.sendMessage(
        from,
        {
          text: `Got it, I'll chat with @${digitsOnly(resolved.jid)} here 🌹`,
          mentions: [resolved.jid]
        },
        { quoted: m }
      );
    }

    // Remove a chosen person in a group
    if (sub === 'stop' || sub === 'remove' || sub === 'del') {
      if (!isGroup) {
        return sock.sendMessage(from, { text: `Use *${prefix}rose off* in PM.` }, { quoted: m });
      }
      if (!(await canToggleChat(sock, m, from, sender, isGroup, isOwner))) {
        return sock.sendMessage(from, { text: 'Group admins or owner only.' }, { quoted: m });
      }

      const target = getTargetJid(m, args.slice(1));
      if (!target) {
        return sock.sendMessage(
          from,
          { text: `Tag or reply to the person to remove.\nExample: *${prefix}rose stop @user*` },
          { quoted: m }
        );
      }

      const resolved = await resolveParticipantIds(sock, from, target);
      const removed = removeGroupUser(from, resolved.ids);

      return sock.sendMessage(
        from,
        {
          text: removed
            ? `Okay, stopped auto-replying to @${digitsOnly(resolved.jid)}.`
            : `That person wasn't on the list.`,
          mentions: [resolved.jid]
        },
        { quoted: m }
      );
    }

    // List chosen users in a group
    if (args.length === 1 && (sub === 'list' || sub === 'users')) {
      if (!isGroup) {
        return sock.sendMessage(from, { text: 'This command is for groups.' }, { quoted: m });
      }
      const list = getGroupUsers(from);
      if (!list.length) {
        return sock.sendMessage(
          from,
          { text: `No one is selected yet. Use *${prefix}rose chat @user* to pick someone.` },
          { quoted: m }
        );
      }

      const mentions = list.map((u) => u.jid);
      const lines = list.map((u, i) => `${i + 1}. @${digitsOnly(u.jid)}`).join('\n');
      return sock.sendMessage(
        from,
        { text: `Chatting with:\n${lines}`, mentions },
        { quoted: m }
      );
    }

    // Clear chosen users in a group
    if (args.length === 1 && sub === 'clearusers') {
      if (!isGroup) return;
      if (!(await canToggleChat(sock, m, from, sender, isGroup, isOwner))) {
        return sock.sendMessage(from, { text: 'Group admins or owner only.' }, { quoted: m });
      }
      clearGroupUsers(from);
      return sock.sendMessage(from, { text: 'Cleared all chosen users for this group.' }, { quoted: m });
    }

    // Owner: auto-reply in ALL PMs
    if (sub === 'pm' && (args[1] === 'on' || args[1] === 'off')) {
      if (!isOwner) {
        return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
      }
      const next = args[1] === 'on';
      setPmAllRose(next);
      return sock.sendMessage(
        from,
        { text: `Auto-reply for all PMs is now *${next ? 'ON' : 'OFF'}*.` },
        { quoted: m }
      );
    }

    // Owner: global toggle
    if (sub === 'global' && (args[1] === 'on' || args[1] === 'off')) {
      if (!isOwner) {
        return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
      }
      const next = args[1] === 'on';
      setGlobalRose(next);
      return sock.sendMessage(
        from,
        { text: `Global auto-reply is now *${next ? 'ON' : 'OFF'}*.` },
        { quoted: m }
      );
    }

    // Status check
    if (args.length === 1 && sub === 'status') {
      const state = readState();
      const chatActive = isRoseEnabled(from, isGroup);
      const chosenCount = isGroup ? getGroupUsers(from).length : 0;

      return sock.sendMessage(
        from,
        {
          text:
            `Status here: *${chatActive ? 'ON' : 'OFF'}*\n` +
            `All PMs: *${state.pmAll ? 'ON' : 'OFF'}*\n` +
            `Global: *${state.global ? 'ON' : 'OFF'}*` +
            (isGroup ? `\nChosen users here: *${chosenCount}*` : '')
        },
        { quoted: m }
      );
    }

    // Clear conversation memory
    if (args.length === 1 && (sub === 'clear' || sub === 'reset')) {
      roseaiHistory.delete(`${from}_${sender}`);
      return sock.sendMessage(from, { text: 'Memory cleared! Fresh start 🌹' }, { quoted: m });
    }

    const query = args.join(' ').trim();

    if (!query) {
      const active = isRoseEnabled(from, isGroup);
      return sock.sendMessage(
        from,
        {
          text:
            `Hey! 💗 Auto-reply here is currently *${active ? 'ON' : 'OFF'}*.\n\n` +
            `*Controls:*\n` +
            `${prefix}rose on / ${prefix}rose off\n` +
            `${prefix}rose chat @user (choose person in group)\n` +
            `${prefix}rose stop @user / ${prefix}rose list\n` +
            `${prefix}rose status / ${prefix}rose clear\n` +
            (isOwner ? `${prefix}rose pm on|off (reply in all PMs)\n` : '') +
            `\nOr just talk to me directly, ask for a surah/recitation, anime pics, or ask me to draw something!`
        },
        { quoted: m }
      );
    }

    if (alreadyReplied(m.key.id)) return;
    await processRoseQuery({ sock, m, from, sender, query });
  },

  // Automatic message handler
  async onMessage({ sock, m, from, sender, body, prefix, isOwner, isGroup }) {
    const trimmed = body.trim();
    const lower = trimmed.toLowerCase();

    if (lower === 'rose on' || lower === 'rose enable') {
      if (!(await canToggleChat(sock, m, from, sender, isGroup, isOwner))) return false;
      if (alreadyReplied(m.key.id)) return true;

      setChatRose(from, true);
      const replyMsg = isGroup
        ? `Hey! Use *${prefix}rose chat @user* to pick who I should chat with here (or reply directly to my messages).`
        : `Hey! I'm here now and I'll reply to your messages 🌹 (say *${prefix}rose off* anytime to stop)`;

      await sock.sendMessage(from, { text: replyMsg }, { quoted: m });
      return true;
    }

    if (lower === 'rose off' || lower === 'rose disable') {
      if (!(await canToggleChat(sock, m, from, sender, isGroup, isOwner))) return false;
      if (alreadyReplied(m.key.id)) return true;

      setChatRose(from, false);
      await sock.sendMessage(from, { text: 'Okay, auto-reply turned off here.' }, { quoted: m });
      return true;
    }

    if (!isRoseEnabled(from, isGroup)) return false;

    if (isGroup) {
      const chosenUsers = getGroupUsers(from);
      if (chosenUsers.length > 0) {
        if (!isChosenGroupUser(from, sender, m)) return false;
      } else {
        if (!isReplyToBot(sock, m)) return false;
      }
    }

    if (alreadyReplied(m.key.id)) return true;

    await processRoseQuery({ sock, m, from, sender, query: trimmed });
    return true;
  }
};
