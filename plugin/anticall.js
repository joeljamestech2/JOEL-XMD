import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');
const LISTENER_KEY = Symbol.for('joelxmd.anticall.attached');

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

function ensureAntiCallListener(sock, config) {
  if (!sock?.ev || sock.ev[LISTENER_KEY]) return;
  sock.ev[LISTENER_KEY] = true;

  sock.ev.on('call', async (calls) => {
    const settings = loadSettings();
    const mode = settings.anticall;
    if (!mode || mode === 'off') return;

    const ownerDigits = (config.OWNER_NUMBER || '').replace(/\D/g, '');
    for (const call of calls || []) {
      if (call.status !== 'offer' || !call.from) continue;
      const callerDigits = call.from.split(':')[0].split('@')[0];
      if (ownerDigits && callerDigits === ownerDigits) continue;

      try {
        await sock.rejectCall(call.id, call.from);
        await sock.sendMessage(call.from, {
          text: `Calls are disabled on *${config.BOT_NAME}*. Your call was automatically rejected.`
        });
        if (mode === 'block') {
          await sock.updateBlockStatus(call.from, 'block');
        }
      } catch {
        // Ignore transient call reject errors
      }
    }
  });
}

export default {
  command: 'anticall',
  aliases: ['rejectcall'],
  category: 'owner',
  description: 'Automatically reject incoming WhatsApp voice and video calls.',
  usage: 'anticall <on|block|off|status>',

  async execute({ sock, m, from, args, isOwner, config, prefix }) {
    ensureAntiCallListener(sock, config);

    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const settings = loadSettings();
    const action = (args[0] || '').toLowerCase();

    if (action === 'on' || action === 'reject') {
      settings.anticall = 'on';
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Anticall enabled (mode: auto-reject calls).' }, { quoted: m });
    }

    if (action === 'block') {
      settings.anticall = 'block';
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Anticall enabled (mode: reject + block caller).' }, { quoted: m });
    }

    if (action === 'off') {
      settings.anticall = 'off';
      saveSettings(settings);
      return sock.sendMessage(from, { text: 'Anticall disabled.' }, { quoted: m });
    }

    return sock.sendMessage(
      from,
      {
        text: `Anticall status: *${(settings.anticall || 'off').toUpperCase()}*\nUsage: ${prefix}anticall on | block | off`
      },
      { quoted: m }
    );
  }
};
