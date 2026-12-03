import 'dotenv/config';

function parseBooleanEnv(val, fallback = true) {
  if (val === undefined || val === null || String(val).trim() === '') {
    return fallback;
  }
  const normalized = String(val).trim().toLowerCase();
  if (['true', '1', 'on', 'yes'].includes(normalized)) return true;
  if (['false', '0', 'off', 'no'].includes(normalized)) return false;
  return fallback;
}

const DEFAULT_EMOJIS = ['❤️', '🔥', '😂', '😮', '👍', '🎉'];
const DEFAULT_STATUS_EMOJIS = ['❤️', '🔥', '👀', '😍'];

function pickRandomEmoji(emojis = DEFAULT_EMOJIS) {
  if (!Array.isArray(emojis) || emojis.length === 0) return '❤️';
  const idx = Math.floor(Math.random() * emojis.length);
  return emojis[idx];
}

function getEmojiPool(customEmojis, envVarName, fallbackPool) {
  if (Array.isArray(customEmojis) && customEmojis.length > 0) {
    return customEmojis;
  }
  const envList = (process.env[envVarName] || '')
    .split(',')
    .map((e) => e.trim())
    .filter(Boolean);
  return envList.length > 0 ? envList : fallbackPool;
}

function resolveEnabled(optValue, envVarName, fallback = true) {
  if (typeof optValue === 'boolean') return optValue;
  return parseBooleanEnv(process.env[envVarName], fallback);
}

/**
 * Automatically reacts to incoming WhatsApp messages (enabled by default).
 */
export async function handleAutoReact(sock, m, options = {}) {
  try {
    const enabled = resolveEnabled(options.enabled, 'AUTO_REACT', true);

    if (!enabled || !m?.key || !m.message) return false;
    if (m.key.fromMe) return false;
    if (m.key.remoteJid === 'status@broadcast') return false;
    if (m.message.reactionMessage) return false;

    const pool = getEmojiPool(options.emojis, 'AUTO_REACT_EMOJIS', DEFAULT_EMOJIS);
    const emoji = options.emoji || pickRandomEmoji(pool);

    await sock.sendMessage(m.key.remoteJid, {
      react: {
        text: emoji,
        key: m.key
      }
    });

    return true;
  } catch {
    return false;
  }
}

/**
 * Automatically views/marks incoming WhatsApp status updates as seen (enabled by default).
 */
export async function handleAutoViewStatus(sock, m, options = {}) {
  try {
    const enabled = resolveEnabled(options.enabled, 'AUTO_VIEW_STATUS', true);

    if (!enabled || !m?.key) return false;
    if (m.key.remoteJid !== 'status@broadcast') return false;
    if (m.key.fromMe) return false;

    const participant = m.key.participant || m.participant;

    await sock.readMessages([
      {
        remoteJid: 'status@broadcast',
        id: m.key.id,
        participant
      }
    ]);

    return true;
  } catch {
    return false;
  }
}

/**
 * Optionally reacts to incoming WhatsApp statuses when enabled.
 */
export async function handleAutoReactStatus(sock, m, options = {}) {
  try {
    const enabled = resolveEnabled(options.enabled, 'AUTO_REACT_STATUS', false);

    if (!enabled || !m?.key || !m.message) return false;
    if (m.key.remoteJid !== 'status@broadcast') return false;
    if (m.key.fromMe) return false;

    const participant = m.key.participant || m.participant;
    if (!participant) return false;

    const pool = getEmojiPool(
      options.emojis,
      'AUTO_REACT_STATUS_EMOJIS',
      DEFAULT_STATUS_EMOJIS
    );
    const emoji = options.emoji || pickRandomEmoji(pool);

    await sock.sendMessage(
      'status@broadcast',
      {
        react: {
          text: emoji,
          key: m.key
        }
      },
      {
        statusJidList: [participant]
      }
    );

    return true;
  } catch {
    return false;
  }
}

/**
 * Combined handler for Baileys `messages.upsert` events.
 */
export async function handleNewEvents(sock, upsert, options = {}) {
  if (!upsert?.messages || !Array.isArray(upsert.messages)) return;
  if (upsert.type && upsert.type !== 'notify') return;

  for (const m of upsert.messages) {
    if (!m?.key) continue;

    if (m.key.remoteJid === 'status@broadcast') {
      await handleAutoViewStatus(sock, m, options.autoViewStatus);
      await handleAutoReactStatus(sock, m, options.autoReactStatus);
    } else {
      await handleAutoReact(sock, m, options.autoReact);
    }
  }
}

export default {
  handleAutoReact,
  handleAutoViewStatus,
  handleAutoReactStatus,
  handleNewEvents
};
