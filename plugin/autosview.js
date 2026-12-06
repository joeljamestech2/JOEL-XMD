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

function saveSettings(data) {
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export default {
  command: 'autosview',
  aliases: ['autoviewstatus', 'statusview'],
  category: 'owner',
  description: 'Automatically view incoming WhatsApp status updates without reacting.',
  usage: 'autosview <on|off|status>',

  async execute({ sock, m, from, args, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const settings = loadSettings();
    const action = (args[0] || '').toLowerCase();

    if (action === 'on') {
      settings.autosview = true;
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Auto status view enabled.' }, { quoted: m });
    }

    if (action === 'off') {
      settings.autosview = false;
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Auto status view disabled.' }, { quoted: m });
    }

    return sock.sendMessage(
      from,
      { text: `Auto status view: *${settings.autosview ? 'ON' : 'OFF'}*\nUsage: ${prefix}autosview on | off` },
      { quoted: m }
    );
  }
};
