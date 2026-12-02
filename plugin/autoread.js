import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');
const LISTENER_KEY = Symbol.for('joelxmd.autoread.attached');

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

function ensureAutoReadListener(sock) {
  if (!sock?.ev || sock.ev[LISTENER_KEY]) return;
  sock.ev[LISTENER_KEY] = true;

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const msg = messages?.[0];
    if (!msg || msg.key.fromMe) return;
    const jid = msg.key.remoteJid;
    if (!jid || jid === 'status@broadcast') return;

    const settings = loadSettings();
    if (!settings.autoread) return;

    try {
      await sock.readMessages([msg.key]);
    } catch {
      // Ignore transient read errors
    }
  });
}

export default {
  command: 'autoread',
  aliases: ['readall'],
  category: 'owner',
  description: 'Automatically mark incoming WhatsApp messages as read (blue ticks).',
  usage: 'autoread <on|off|status>',

  async execute({ sock, m, from, args, isOwner, prefix }) {
    ensureAutoReadListener(sock);

    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const settings = loadSettings();
    const action = (args[0] || '').toLowerCase();

    if (action === 'on') {
      settings.autoread = true;
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Autoread enabled.' }, { quoted: m });
    }

    if (action === 'off') {
      settings.autoread = false;
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Autoread disabled.' }, { quoted: m });
    }

    return sock.sendMessage(
      from,
      { text: `Autoread status: *${settings.autoread ? 'ON' : 'OFF'}*\nUsage: ${prefix}autoread on | off` },
      { quoted: m }
    );
  }
};
