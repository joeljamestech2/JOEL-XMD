import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');
const LISTENER_KEY = Symbol.for('joelxmd.autostatuslike.attached');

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

function ensureAutoStatusLikeListener(sock) {
  if (!sock?.ev || sock.ev[LISTENER_KEY]) return;
  sock.ev[LISTENER_KEY] = true;

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const msg = messages?.[0];
    if (!msg || msg.key.fromMe) return;
    if (msg.key.remoteJid !== 'status@broadcast') return;

    const settings = loadSettings();
    if (!settings.autostatusLike) return;

    const participant = msg.key.participant || msg.participant;
    if (!participant) return;

    try {
      await sock.readMessages([msg.key]);
      await sock.sendMessage(
        'status@broadcast',
        { react: { text: settings.autostatusEmoji || '💚', key: msg.key } },
        { statusJidList: [participant] }
      );
    } catch {
      // Ignore transient status react errors
    }
  });
}

export default {
  command: 'autostatus',
  aliases: ['autostatuslike', 'statuslike'],
  category: 'owner',
  description: 'Automatically view and react/like incoming WhatsApp status updates.',
  usage: 'autostatus [like] <on|off|emoji <symbol>|status>',

  async execute({ sock, m, from, args, isOwner, prefix }) {
    ensureAutoStatusLikeListener(sock);

    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const settings = loadSettings();
    const cleanedArgs = args[0]?.toLowerCase() === 'like' ? args.slice(1) : args;
    const action = (cleanedArgs[0] || '').toLowerCase();

    if (action === 'on') {
      settings.autostatusLike = true;
      saveSettings(settings);
      return sock.sendMessage(
        from,
        { text: `Autostatus like enabled (emoji: ${settings.autostatusEmoji || '💚'}).` },
        { quoted: m }
      );
    }

    if (action === 'off') {
      settings.autostatusLike = false;
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Autostatus like disabled.' }, { quoted: m });
    }

    if (action === 'emoji' && cleanedArgs[1]) {
      settings.autostatusEmoji = cleanedArgs[1];
      settings.autostatusLike = true;
      saveSettings(settings);
      return sock.sendMessage(
        from,
        { text: `Autostatus like emoji set to ${cleanedArgs[1]} and enabled.` },
        { quoted: m }
      );
    }

    return sock.sendMessage(
      from,
      {
        text: `Autostatus like: *${settings.autostatusLike ? 'ON' : 'OFF'}*\nEmoji: ${settings.autostatusEmoji || '💚'}\nUsage: ${prefix}autostatus like on | off | emoji ❤️`
      },
      { quoted: m }
    );
  }
};
