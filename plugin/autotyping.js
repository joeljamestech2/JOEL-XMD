import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');
const LISTENER_KEY = Symbol.for('joelxmd.autotyping.attached');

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

function ensureAutoTypingListener(sock) {
  if (!sock?.ev || sock.ev[LISTENER_KEY]) return;
  sock.ev[LISTENER_KEY] = true;

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const msg = messages?.[0];
    if (!msg || msg.key.fromMe) return;
    const jid = msg.key.remoteJid;
    if (!jid || jid === 'status@broadcast') return;

    const settings = loadSettings();
    if (!settings.autotyping) return;

    try {
      await sock.sendPresenceUpdate('composing', jid);
    } catch {
      // Ignore transient presence errors
    }
  });
}

export default {
  command: 'autotyping',
  aliases: ['typing'],
  category: 'owner',
  description: 'Show typing indicator automatically when receiving messages.',
  usage: 'autotyping <on|off|status>',

  async execute({ sock, m, from, args, isOwner, prefix }) {
    ensureAutoTypingListener(sock);

    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const settings = loadSettings();
    const action = (args[0] || '').toLowerCase();

    if (action === 'on') {
      settings.autotyping = true;
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Autotyping enabled.' }, { quoted: m });
    }

    if (action === 'off') {
      settings.autotyping = false;
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Autotyping disabled.' }, { quoted: m });
    }

    return sock.sendMessage(
      from,
      { text: `Autotyping status: *${settings.autotyping ? 'ON' : 'OFF'}*\nUsage: ${prefix}autotyping on | off` },
      { quoted: m }
    );
  }
};
