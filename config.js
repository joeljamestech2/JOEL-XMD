import fs from 'fs';
import path from 'path';

function parseBool(val, fallback = false) {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'boolean') return val;
  return ['true', '1', 'yes', 'on'].includes(String(val).trim().toLowerCase());
}

const config = {
  // Core Bot Identity
  BOT_NAME: process.env.BOT_NAME || 'JOEL-XMD',
  DEVELOPER: process.env.DEVELOPER || 'joeljamestech',
  OWNER_NUMBER: process.env.OWNER_NUMBER || '255781144539',
  PAIRING_NUMBER: process.env.PAIRING_NUMBER || '',
  REPO_URL: process.env.REPO_URL || 'https://github.com/joeljamestech2/JOEL-XMD',

  // Session & Execution
  SESSION_ID: process.env.SESSION_ID || '',
  SESSION_DIR: path.resolve(process.cwd(), process.env.SESSION_DIR || 'session'),
  PREFIX: process.env.PREFIX || '.',
  MODE: (process.env.MODE || 'public').toLowerCase(), // 'public' | 'private'

  // Presence & Call Automation
  PRESENCE: (process.env.PRESENCE || 'online').toLowerCase(), // 'online' | 'typing' | 'recording' | ''
  AUTO_REJECT_CALL: parseBool(process.env.AUTO_REJECT_CALL, false),

  // Message Read & Status Automation
  READ_MESSAGE: parseBool(process.env.READ_MESSAGE, false),
  AUTO_STATUS_SEEN: parseBool(process.env.AUTO_STATUS_SEEN ?? process.env.AUTO_STATUS_VIEW, true),
  AUTO_STATUS_VIEW: parseBool(process.env.AUTO_STATUS_VIEW ?? process.env.AUTO_STATUS_SEEN, true),
  AUTO_STATUS_REACT: parseBool(process.env.AUTO_STATUS_REACT, true),
  AUTO_STATUS_REACT_EMOJI: process.env.AUTO_STATUS_REACT_EMOJI || '🐶', // leave '' for random status emoji
  AUTO_STATUS_REPLY: parseBool(process.env.AUTO_STATUS_REPLY, false),
  AUTO_STATUS_MSG: process.env.AUTO_STATUS_MSG || 'Status viewed by JOEL-XMD!',

  // Public & Custom Message Reactions
  AUTO_REACT: parseBool(process.env.AUTO_REACT, false),
  CUSTOM_REACT: parseBool(process.env.CUSTOM_REACT, false),
  CUSTOM_REACT_EMOJIS: process.env.CUSTOM_REACT_EMOJIS || '🥲,😂,👍🏻,🙂,😔'
};

export default config;
