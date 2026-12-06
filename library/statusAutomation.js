import fs from 'fs';
import path from 'path';

const STATUS_REACT_EMOJIS = [
  '❤️', '💸', '😇', '🍂', '💥', '💯', '🔥', '💫', '💎', '💗',
  '🤍', '🖤', '👀', '🙌', '🙆', '🚩', '🥰', '💐', '😎', '🤎',
  '✅', '🫀', '🧡', '😁', '😄', '🌸', '🕊️', '🌷', '⛅', '🌟',
  '🗿', '💜', '💙', '🌝', '💚'
];

export function isFlagEnabled(envVal, cfgVal, fallback = false) {
  const val = envVal ?? cfgVal ?? fallback;
  if (typeof val === 'boolean') return val;
  return ['true', '1', 'yes', 'on'].includes(String(val).trim().toLowerCase());
}

export async function markReadIfEnabled(sock, m, config) {
  const readMessageEnabled = isFlagEnabled(process.env.READ_MESSAGE, config.READ_MESSAGE, false);
  if (!readMessageEnabled || !m?.key || m.key.remoteJid === 'status@broadcast' || m.key.fromMe) {
    return;
  }

  try {
    await sock.readMessages([m.key]);
  } catch (err) {
    console.error('[READ MESSAGE ERROR]', err);
  }
}

function readStatusSettings() {
  try {
    const file = path.resolve(process.cwd(), 'owner_settings.json');
    if (!fs.existsSync(file)) return {};
    const value = JSON.parse(fs.readFileSync(file, 'utf8'));
    return value && typeof value === 'object' ? value : {};
  } catch (err) {
    console.error('[STATUS SETTINGS ERROR]', err);
    return {};
  }
}

export async function handleStatusAutomation(sock, m, config) {
  if (!m?.key || m.key.remoteJid !== 'status@broadcast') return false;

  const saved = readStatusSettings();
  const autoStatusSeenEnabled = Boolean(saved.autosview) || isFlagEnabled(
    process.env.AUTO_STATUS_SEEN,
    saved.AUTO_STATUS_SEEN ?? saved.AUTO_STATUS_VIEW ?? config.AUTO_STATUS_SEEN ?? config.AUTO_STATUS_VIEW,
    false
  );
  const autoStatusReactEnabled = Boolean(saved.autostatusLike) || isFlagEnabled(
    process.env.AUTO_STATUS_REACT,
    saved.AUTO_STATUS_REACT ?? config.AUTO_STATUS_REACT,
    false
  );
  const autoStatusReplyEnabled = isFlagEnabled(
    process.env.AUTO_STATUS_REPLY,
    saved.AUTO_STATUS_REPLY ?? config.AUTO_STATUS_REPLY,
    false
  );

  // A status message can arrive without a normal message body. Its key is enough.
  if (!autoStatusSeenEnabled && !autoStatusReactEnabled && !autoStatusReplyEnabled) {
    return true;
  }

  const statusUser = m.key.participant || m.participant;

  if (autoStatusSeenEnabled) {
    try {
      await sock.readMessages([m.key]);
      console.log('[AUTO STATUS VIEW] Viewed status from', statusUser || 'unknown sender');
    } catch (err) {
      console.error('[AUTO STATUS VIEW ERROR]', err);
    }
  }

  if (autoStatusReactEnabled && statusUser) {
    try {
      const botJid = sock.user?.id
        ? sock.user.id.split(':')[0].split('@')[0] + '@s.whatsapp.net'
        : null;
      const customEmoji = String(
        saved.autostatusEmoji || process.env.AUTO_STATUS_REACT_EMOJI ||
        saved.AUTO_STATUS_REACT_EMOJI || config.AUTO_STATUS_REACT_EMOJI || ''
      ).trim();
      const reactEmoji = customEmoji || STATUS_REACT_EMOJIS[
        Math.floor(Math.random() * STATUS_REACT_EMOJIS.length)
      ];
      const statusJidList = [...new Set([statusUser, botJid].filter(Boolean))];

      await sock.sendMessage(
        'status@broadcast',
        { react: { text: reactEmoji, key: m.key } },
        { statusJidList }
      );
      console.log('[AUTO STATUS REACT] Sent', reactEmoji, 'to status from', statusUser);
    } catch (err) {
      console.error('[AUTO STATUS REACT ERROR]', err);
    }
  } else if (autoStatusReactEnabled) {
    console.warn('[AUTO STATUS REACT] Cannot react: status sender JID is missing.');
  }

  if (autoStatusReplyEnabled && statusUser) {
    try {
      const replyText = String(
        process.env.AUTO_STATUS_MSG || saved.AUTO_STATUS_MSG || config.AUTO_STATUS_MSG || 'Status viewed!'
      );
      await sock.sendMessage(statusUser, { text: replyText }, { quoted: m });
    } catch (err) {
      console.error('[AUTO STATUS REPLY ERROR]', err);
    }
  }

  return true;
}
