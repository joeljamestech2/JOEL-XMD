import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');
const LISTENER_KEY = Symbol.for('joelxmd.alwaysonline.attached');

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

function isAlwaysOnlineEnabled(config) {
  const settings = loadSettings();
  if (typeof settings.alwaysonline === 'boolean') {
    return settings.alwaysonline;
  }
  return Boolean(config?.ALWAYS_ONLINE);
}

function stopOnlineTimer() {
  if (globalThis.__joelAlwaysOnlineTimer) {
    clearInterval(globalThis.__joelAlwaysOnlineTimer);
    globalThis.__joelAlwaysOnlineTimer = null;
  }
}

function startOnlineTimer(sock, config) {
  stopOnlineTimer();
  const ping = async () => {
    if (!isAlwaysOnlineEnabled(config)) {
      stopOnlineTimer();
      return;
    }
    try {
      await sock.sendPresenceUpdate('available');
    } catch {
      // Ignore transient errors
    }
  };
  ping();
  globalThis.__joelAlwaysOnlineTimer = setInterval(ping, 30000);

  if (sock?.ev && !sock.ev[LISTENER_KEY]) {
    sock.ev[LISTENER_KEY] = true;
    sock.ev.on('messages.upsert', async () => {
      if (isAlwaysOnlineEnabled(config)) {
        try {
          await sock.sendPresenceUpdate('available');
        } catch {
          // Ignore
        }
      }
    });
  }
}

export function initAlwaysOnline(sock, config) {
  if (isAlwaysOnlineEnabled(config)) {
    startOnlineTimer(sock, config);
  } else {
    stopOnlineTimer();
  }
}

export default {
  command: 'alwaysonline',
  aliases: ['online'],
  category: 'owner',
  description: 'Keep the bot WhatsApp presence status set to available/online.',
  usage: 'alwaysonline <on|off|status>',

  async execute({ sock, m, from, args, isOwner, prefix, config }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const settings = loadSettings();
    const action = (args[0] || '').toLowerCase();

    if (action === 'on') {
      settings.alwaysonline = true;
      saveSettings(settings);
      startOnlineTimer(sock, config);
      return sock.sendMessage(from, { text: 'Always-online enabled.' }, { quoted: m });
    }

    if (action === 'off') {
      settings.alwaysonline = false;
      saveSettings(settings);
      stopOnlineTimer();
      await sock.sendPresenceUpdate('unavailable').catch(() => {});
      return sock.sendMessage(from, { text: 'Always-online disabled.' }, { quoted: m });
    }

    const currentState = isAlwaysOnlineEnabled(config);
    return sock.sendMessage(
      from,
      {
        text: `Always-online status: *${currentState ? 'ON' : 'OFF'}* (Config default: *${config?.ALWAYS_ONLINE ? 'ON' : 'OFF'}*)\nUsage: ${prefix}alwaysonline on | off`
      },
      { quoted: m }
    );
  }
};
