import 'dotenv/config';

export default {
  BOT_NAME: process.env.BOT_NAME || 'JOEL-XMD',
  DEVELOPER: 'joeljamestech',
  REPO_URL: 'https://github.com/joeljamestech2/JOEL-XMD',
  PAIRING_NUMBER: process.env.PAIRING_NUMBER || '255781144539',
  OWNER_NUMBER: process.env.OWNER_NUMBER || process.env.PAIRING_NUMBER || '',
  OWNER_NAME: process.env.OWNER_NAME || 'joeljamestech',
  PREFIX: process.env.PREFIX || '.',
  MODE: (process.env.MODE || 'public').toLowerCase(),
  SESSION_DIR: './session'
};
