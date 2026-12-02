import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');
const EDITABLE_KEYS = new Set(['BOT_NAME', 'OWNER_NAME', 'PREFIX', 'MODE']);

function loadSettings() {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) return {};
    return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveSettings(data) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export default {
  command: 'allvar',
  aliases: ['env', 'getvars', 'configvars'],
  category: 'owner',
  description: 'View non-secret bot configuration variables or update runtime bot variables.',
  usage: 'allvar [set <BOT_NAME|OWNER_NAME|PREFIX|MODE> <value>]',

  async execute({ sock, m, from, args, isOwner, config, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const action = (args[0] || '').toLowerCase();
    if (action === 'set') {
      const key = (args[1] || '').toUpperCase();
      const val = args.slice(2).join(' ').trim();
      if (!EDITABLE_KEYS.has(key) || !val) {
        return sock.sendMessage(
          from,
          {
            text: `Allowed keys: ${Array.from(EDITABLE_KEYS).join(', ')}\nUsage: ${prefix}allvar set PREFIX !`
          },
          { quoted: m, rawFont: true }
        );
      }

      if (key === 'MODE' && !['public', 'private'].includes(val.toLowerCase())) {
        return sock.sendMessage(from, { text: 'MODE must be either "public" or "private".' }, { quoted: m });
      }

      const nextVal = key === 'MODE' ? val.toLowerCase() : val;
      config[key] = nextVal;
      const settings = loadSettings();
      settings.vars = { ...(settings.vars || {}), [key]: nextVal };
      saveSettings(settings);

      return sock.sendMessage(
        from,
        { text: `Updated ${key} = ${nextVal}` },
        { quoted: m, rawFont: true }
      );
    }

    const settings = loadSettings();
    const lines = [
      `*${config.BOT_NAME} Variables*`,
      '',
      `BOT_NAME: ${config.BOT_NAME}`,
      `OWNER_NAME: ${config.OWNER_NAME}`,
      `OWNER_NUMBER: ${config.OWNER_NUMBER || 'Not set'}`,
      `PAIRING_NUMBER: ${config.PAIRING_NUMBER || 'Not set'}`,
      `PREFIX: ${config.PREFIX}`,
      `MODE: ${config.MODE}`,
      `SESSION_DIR: ${config.SESSION_DIR || './session'}`,
      `GEMINI_API_KEY: ${process.env.GEMINI_API_KEY ? 'Configured (hidden)' : 'Not set'}`,
      '',
      `*Automation Toggles*`,
      `ANTICALL: ${String(settings.anticall || 'off').toUpperCase()}`,
      `AUTOBIO: ${settings.autobio ? 'ON' : 'OFF'}`,
      `AUTOTYPING: ${settings.autotyping ? 'ON' : 'OFF'}`,
      `AUTORECORDING: ${settings.autorecording ? 'ON' : 'OFF'}`,
      `AUTOSTATUS_LIKE: ${settings.autostatusLike ? 'ON' : 'OFF'}`,
      `ALWAYSONLINE: ${settings.alwaysonline ? 'ON' : 'OFF'}`,
      `AUTOREAD: ${settings.autoread ? 'ON' : 'OFF'}`,
      `AUTOSVIEW: ${settings.autosview ? 'ON' : 'OFF'}`,
      `ANTIDELETE: ${String(settings.antidelete || 'off').toUpperCase()}`,
      '',
      `Edit runtime config: ${prefix}allvar set <KEY> <VALUE>`
    ];

    return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
  }
};
