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
  command: 'autostatus',
  aliases: ['autostatuslike', 'statuslike'],
  category: 'owner',
  description: 'Automatically react to WhatsApp statuses.',
  usage: 'autostatus on/off/emoji ❤️',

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
      settings.autostatusLike = true;
      saveSettings(settings);

      return sock.sendMessage(
        from,
        {
          text: `✅ Auto status reaction enabled!\nEmoji: ${settings.autostatusEmoji || '💚'}`
        },
        { quoted: m }
      );
    }

    if (action === 'off') {
      settings.autostatusLike = false;
      saveSettings(settings);

      return sock.sendMessage(
        from,
        { text: '❌ Auto status reaction disabled!' },
        { quoted: m }
      );
    }

    if (action === 'emoji') {
      const emoji = args.slice(1).join(' ').trim();

      if (!emoji) {
        return sock.sendMessage(
          from,
          { text: `Example: ${prefix}autostatus emoji ❤️` },
          { quoted: m }
        );
      }

      settings.autostatusEmoji = emoji;
      settings.autostatusLike = true;
      saveSettings(settings);

      return sock.sendMessage(
        from,
        { text: `✅ Status reaction emoji changed to ${emoji}` },
        { quoted: m }
      );
    }

    if (action === 'status') {
      return sock.sendMessage(
        from,
        {
          text:
            `AUTO STATUS REACTION: *${settings.autostatusLike ? 'ON' : 'OFF'}*\n` +
            `EMOJI: ${settings.autostatusEmoji || '💚'}\n\n` +
            `Usage:\n${prefix}autostatus on\n` +
            `${prefix}autostatus off\n` +
            `${prefix}autostatus emoji ❤️`
        },
        { quoted: m }
      );
    }

    return sock.sendMessage(
      from,
      { text: `Usage: ${prefix}autostatus on/off/emoji ❤️` },
      { quoted: m }
    );
  }
};
