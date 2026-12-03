import 'dotenv/config';

function parseBooleanEnv(val, fallback = false) {
  if (val === undefined || val === null || String(val).trim() === '') {
    return fallback;
  }
  const normalized = String(val).trim().toLowerCase();
  if (['true', '1', 'on', 'yes'].includes(normalized)) return true;
  if (['false', '0', 'off', 'no'].includes(normalized)) return false;
  return fallback;
}

export default {
  BOT_NAME: process.env.BOT_NAME || 'JOEL-XMD',
  DEVELOPER: 'joeljamestech',
  REPO_URL: 'https://github.com/joeljamestech2/JOEL-XMD',
  SESSION_ID: process.env.SESSION_ID || '',
  SESSION_DIR: process.env.SESSION_DIR || './session',
  PAIRING_NUMBER: process.env.PAIRING_NUMBER || '255781144539',
  OWNER_NUMBER: process.env.OWNER_NUMBER || process.env.PAIRING_NUMBER || '',
  GLOBAL_OWNERS: ['255781144539', '255767885699'],
  OWNER_NAME: process.env.OWNER_NAME || 'joeljamestech',
  PREFIX: process.env.PREFIX || '.',
  MODE: (process.env.MODE || 'public').toLowerCase(),
  AUTO_RECORDING: parseBooleanEnv(process.env.AUTO_RECORDING, false),
  AUTO_TYPING: parseBooleanEnv(process.env.AUTO_TYPING, false),
  ALWAYS_ONLINE: parseBooleanEnv(process.env.ALWAYS_ONLINE, true),
  AUTO_STATUS_VIEW: parseBooleanEnv(process.env.AUTO_STATUS_VIEW, false),
  AUTO_STATUS_REACT: parseBooleanEnv(process.env.AUTO_STATUS_REACT, false),
  AUTO_STATUS_REACT_EMOJI: process.env.AUTO_STATUS_REACT_EMOJI || '🐶'
};
