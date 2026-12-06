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
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(settings, null, 2), 'utf8');
}

export default {
  command: 'typing',
  aliases: ['type'],
  category: 'owner',
  description: 'Enable or disable typing presence.',
  usage: 'typing on/off',

  async execute({ sock, from, args, isOwner }) {
    if (!isOwner) return;

    const action = (args[0] || '').toLowerCase();
    const settings = loadSettings();

    if (action === 'on') {
      settings.typingEnabled = true;
      saveSettings(settings);

      await sock.sendMessage(from, {
        text: 'Typing enabled'
      }).catch(() => {});

      await sock.sendPresenceUpdate('composing', from).catch(() => {});
    }

    if (action === 'off') {
      settings.typingEnabled = false;
      saveSettings(settings);

      await sock.sendMessage(from, {
        text: 'Typing disabled'
      }).catch(() => {});

      await sock.sendPresenceUpdate('paused', from).catch(() => {});
    }

    return;
  }
};
