import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');

const STATUS_REACT_EMOJIS = [
  '❤️', '💚', '💜', '🔥', '😍', '🥰',
  '💯', '🙌', '👏', '🤍', '💙', '✨'
];

export function isFlagEnabled(envVal, cfgVal, fallback = false) {
  const val = envVal ?? cfgVal ?? fallback;

  if (typeof val === 'boolean') return val;

  return ['true', '1', 'yes', 'on'].includes(
    String(val).trim().toLowerCase()
  );
}

function loadOwnerSettings() {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) return {};
    return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) || {};
  } catch (error) {
    console.error('[STATUS SETTINGS ERROR]', error);
    return {};
  }
}

export async function markReadIfEnabled(sock, m, config) {
  const enabled = isFlagEnabled(
    process.env.READ_MESSAGE,
    config.READ_MESSAGE,
    false
  );

  if (!enabled || !m?.key ||
      m.key.remoteJid === 'status@broadcast' ||
      m.key.fromMe) return;

  try {
    await sock.readMessages([m.key]);
  } catch (err) {
    console.error('[READ MESSAGE ERROR]', err);
  }
}

export async function handleStatusAutomation(sock, m, config) {
  if (!m?.key || m.key.remoteJid !== 'status@broadcast') {
    return false;
  }

  const settings = loadOwnerSettings();

  // Auto view status
  const autoView = Boolean(settings.autosview) ||
    isFlagEnabled(
      process.env.AUTO_STATUS_SEEN,
      config.AUTO_STATUS_SEEN ?? config.AUTO_STATUS_VIEW,
      false
    );

  // Auto react to status
  const autoReact = Boolean(settings.autostatusLike) ||
    isFlagEnabled(
      process.env.AUTO_STATUS_REACT,
      config.AUTO_STATUS_REACT,
      false
    );

  const participant = m.key.participant || m.participant;

  if (autoView) {
    try {
      await sock.readMessages([m.key]);
      console.log('[AUTO STATUS] Status viewed.');
    } catch (err) {
      console.error('[AUTO STATUS VIEW ERROR]', err);
    }
  }

  if (autoReact && participant) {
    try {
      const emoji = settings.autostatusEmoji ||
        process.env.AUTO_STATUS_REACT_EMOJI ||
        config.AUTO_STATUS_REACT_EMOJI ||
        STATUS_REACT_EMOJIS[
          Math.floor(Math.random() * STATUS_REACT_EMOJIS.length)
        ];

      const botJid = sock.user?.id
        ? sock.user.id.split(':')[0] + '@s.whatsapp.net'
        : null;

      const statusJidList = [...new Set(
        [participant, botJid].filter(Boolean)
      )];

      await sock.sendMessage(
        'status@broadcast',
        {
          react: {
            text: emoji,
            key: m.key
          }
        },
        {
          statusJidList
        }
      );

      console.log('[AUTO STATUS] React sent:', emoji);
    } catch (err) {
      console.error('[AUTO STATUS REACT ERROR]', err);
    }
  }

  return true;
}
