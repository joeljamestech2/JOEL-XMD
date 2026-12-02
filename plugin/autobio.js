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

function formatUptime(sec) {
  const s = Math.floor(sec);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${h}h ${m}m`;
}

function renderBio(template, config) {
  const now = new Date();
  const time = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  const date = now.toLocaleDateString('en-US');
  return (template || '{bot} Online | {time} | Uptime: {uptime}')
    .replace(/\{bot\}/gi, config.BOT_NAME || 'JOEL-XMD')
    .replace(/\{time\}/gi, time)
    .replace(/\{date\}/gi, date)
    .replace(/\{uptime\}/gi, formatUptime(process.uptime()));
}

function stopBioTimer() {
  if (globalThis.__joelAutoBioTimer) {
    clearInterval(globalThis.__joelAutoBioTimer);
    globalThis.__joelAutoBioTimer = null;
  }
}

function startBioTimer(sock, config) {
  stopBioTimer();
  const run = async () => {
    const settings = loadSettings();
    if (!settings.autobio) {
      stopBioTimer();
      return;
    }
    try {
      await sock.updateProfileStatus(renderBio(settings.autobioTemplate, config));
    } catch {
      // Ignore rate limit errors
    }
  };
  run();
  globalThis.__joelAutoBioTimer = setInterval(run, 60000);
}

export default {
  command: 'autobio',
  aliases: ['autoabout'],
  category: 'owner',
  description: 'Automatically update the bot WhatsApp bio every minute with live time and uptime.',
  usage: 'autobio <on|off|set <template>|status>',

  async execute({ sock, m, from, args, isOwner, config, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const settings = loadSettings();
    const action = (args[0] || '').toLowerCase();

    if (action === 'on') {
      settings.autobio = true;
      saveSettings(settings);
      startBioTimer(sock, config);
      return sock.sendMessage(from, { text: 'Autobio enabled. Profile bio will update every 60 seconds.' }, { quoted: m });
    }

    if (action === 'off') {
      settings.autobio = false;
      saveSettings(settings);
      stopBioTimer();
      return sock.sendMessage(from, { text: 'Autobio disabled.' }, { quoted: m });
    }

    if (action === 'set') {
      const template = args.slice(1).join(' ').trim();
      if (!template) {
        return sock.sendMessage(
          from,
          { text: `Provide a bio template.\nPlaceholders: {bot}, {time}, {date}, {uptime}\nUsage: ${prefix}autobio set {bot} | {time}` },
          { quoted: m }
        );
      }
      settings.autobioTemplate = template;
      settings.autobio = true;
      saveSettings(settings);
      startBioTimer(sock, config);
      return sock.sendMessage(from, { text: `Autobio template updated and enabled:\n${template}` }, { quoted: m });
    }

    return sock.sendMessage(
      from,
      {
        text: `Autobio status: *${settings.autobio ? 'ON' : 'OFF'}*\nTemplate: ${settings.autobioTemplate || '{bot} Online | {time} | Uptime: {uptime}'}\nUsage: ${prefix}autobio on | off | set <template>`
      },
      { quoted: m }
    );
  }
};
