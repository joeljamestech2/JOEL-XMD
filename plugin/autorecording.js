import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');
const LISTENER_KEY = Symbol.for('joelxmd.autorecording.attached');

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

function isAutoRecordingEnabled(config) {
  const settings = loadSettings();
  if (typeof settings.autorecording === 'boolean') {
    return settings.autorecording;
  }
  return Boolean(config?.AUTO_RECORDING);
}

function ensureAutoRecordingListener(sock, config) {
  if (!sock?.ev || sock.ev[LISTENER_KEY]) return;
  sock.ev[LISTENER_KEY] = true;

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const msg = messages?.[0];
    if (!msg || msg.key.fromMe) return;
    const jid = msg.key.remoteJid;
    if (!jid || jid === 'status@broadcast') return;

    if (!isAutoRecordingEnabled(config)) return;

    try {
      await sock.sendPresenceUpdate('recording', jid);
    } catch {
      // Ignore transient presence errors
    }
  });
}

export default {
  command: 'autorecording',
  aliases: ['recording', 'autorecord'],
  category: 'owner',
  description: 'Show audio recording indicator automatically when receiving messages.',
  usage: 'autorecording <on|off|status>',

  async execute({ sock, m, from, args, isOwner, prefix, config }) {
    ensureAutoRecordingListener(sock, config);

    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const settings = loadSettings();
    const action = (args[0] || '').toLowerCase();

    if (action === 'on') {
      settings.autorecording = true;
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Autorecording enabled.' }, { quoted: m });
    }

    if (action === 'off') {
      settings.autorecording = false;
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Autorecording disabled.' }, { quoted: m });
    }

    const currentState = isAutoRecordingEnabled(config);
    return sock.sendMessage(
      from,
      {
        text: `Autorecording status: *${currentState ? 'ON' : 'OFF'}* (Config default: *${config?.AUTO_RECORDING ? 'ON' : 'OFF'}*)\nUsage: ${prefix}autorecording on | off`
      },
      { quoted: m }
    );
  }
};
