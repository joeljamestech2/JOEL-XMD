import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');

function loadSettings() {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) return {};
    return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveSettings(settings) {
  fs.writeFileSync(
    SETTINGS_FILE,
    JSON.stringify(settings, null, 2),
    'utf8'
  );
}

export default {
  command: 'autosview',
  aliases: ['autoviewstatus', 'statusview'],
  category: 'owner',
  description: 'Automatically view WhatsApp statuses.',
  usage: 'autosview on/off/status',

  async execute({ sock, m, from, args, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(
        from,
        { text: 'Owner only command.' },
        { quoted: m }
      );
    }

    const settings = loadSettings();
    const action = (args[0] || 'status').toLowerCase();

    if (action === 'on') {
      settings.autosview = true;
      saveSettings(settings);

      return sock.sendMessage(
        from,
        { text: '✅ Auto status viewing enabled!' },
        { quoted: m }
      );
    }

    if (action === 'off') {
      settings.autosview = false;
      saveSettings(settings);

      return sock.sendMessage(
        from,
        { text: '❌ Auto status viewing disabled!' },
        { quoted: m }
      );
    }

    if (action === 'status') {
      return sock.sendMessage(
        from,
        {
          text: `AUTO STATUS VIEW: *${settings.autosview ? 'ON' : 'OFF'}*\n\nUsage: ${prefix}autosview on/off`
        },
        { quoted: m }
      );
    }

    return sock.sendMessage(
      from,
      { text: `Usage: ${prefix}autosview on/off/status` },
      { quoted: m }
    );
  }
};
