import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');

function getSettings() {
  try {
    return JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

function saveSettings(settings) {
  fs.writeFileSync(
    SETTINGS_FILE,
    JSON.stringify(settings, null, 2)
  );
}

export default {
  command: 'typing',
  aliases: ['type'],
  category: 'owner',
  description: 'Enable or disable typing notifications.',
  usage: 'typing on/off',

  async execute({ args, isOwner }) {
    if (!isOwner) return;

    const settings = getSettings();
    const action = (args[0] || '').toLowerCase();

    if (action === 'on') {
      settings.typingEnabled = true;
      saveSettings(settings);
      return;
    }

    if (action === 'off') {
      settings.typingEnabled = false;
      saveSettings(settings);
      return;
    }
  }
};
