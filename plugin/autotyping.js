import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');
const LISTENER_KEY = Symbol.for('joelxmd.autotyping.attached');

const THUMBNAIL_URL =
  'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/library/amessg.jpeg';
const FORWARDED_NEWSLETTER_JID = '120363414778680194@newsletter';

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

function parseBool(val) {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') return val.trim().toLowerCase() === 'true';
  return false;
}

function isAutoTypingEnabled(settings, config) {
  if (typeof settings?.autotyping === 'boolean') {
    return settings.autotyping;
  }
  if (config && config.AUTO_TYPING !== undefined) {
    return parseBool(config.AUTO_TYPING);
  }
  return parseBool(process.env.AUTO_TYPING);
}

function ensureAutoTypingListener(sock, config) {
  if (!sock?.ev || sock.ev[LISTENER_KEY]) return;
  sock.ev[LISTENER_KEY] = true;

  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;
    const msg = messages?.[0];
    if (!msg || msg.key.fromMe) return;
    const jid = msg.key.remoteJid;
    if (!jid || jid === 'status@broadcast') return;

    const settings = loadSettings();
    if (!isAutoTypingEnabled(settings, config)) return;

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

  async execute({ sock, m, from, args, isOwner, prefix, config }) {
    ensureAutoTypingListener(sock, config);

    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const botName = config?.BOT_NAME || 'JOEL-XMD';
    const developer = config?.DEVELOPER || 'joeljamestech';
    const repoUrl = config?.REPO_URL || 'https://github.com/joeljamestech2/JOEL-XMD';

    const settings = loadSettings();
    const action = (args[0] || '').toLowerCase();

    if (action === 'on' || action === 'off') {
      const enabled = action === 'on';
      settings.autotyping = enabled;
      saveSettings(settings);
      if (config) config.AUTO_TYPING = enabled;

      const text = [
        `╭─❍「 ${botName} AUTOTYPING 」❍`,
        `│ *✍️ status: ${enabled ? 'ON' : 'OFF'}`,
        `│ *⚙️ config sync: AUTO_TYPING=${enabled}`,
        `╰─────❍`
      ].join('\n');

      return sock.sendMessage(
        from,
        {
          text,
          contextInfo: {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
              newsletterJid: FORWARDED_NEWSLETTER_JID,
              newsletterName: botName,
              serverMessageId: 1
            },
            externalAdReply: {
              title: `${botName} — AUTOTYPING ${enabled ? 'ENABLED' : 'DISABLED'}`,
              body: `Developer: ${developer}`,
              thumbnailUrl: THUMBNAIL_URL,
              sourceUrl: repoUrl,
              mediaType: 1,
              renderLargerThumbnail: true
            }
          }
        },
        { quoted: m, rawFont: true }
      );
    }

    const current = isAutoTypingEnabled(settings, config);
    const statusText = [
      `╭─❍「 ${botName} AUTOTYPING 」❍`,
      `│ *✍️ status: ${current ? 'ON' : 'OFF'}`,
      `│ *⚙️ env default: ${parseBool(config?.AUTO_TYPING ?? process.env.AUTO_TYPING) ? 'ON' : 'OFF'}`,
      `│ *📖 usage: ${prefix}autotyping on | off`,
      `╰─────❍`
    ].join('\n');

    return sock.sendMessage(
      from,
      {
        text: statusText,
        contextInfo: {
          forwardingScore: 999,
          isForwarded: true,
          forwardedNewsletterMessageInfo: {
            newsletterJid: FORWARDED_NEWSLETTER_JID,
            newsletterName: botName,
            serverMessageId: 1
          },
          externalAdReply: {
            title: `${botName} — AUTOTYPING STATUS`,
            body: `Developer: ${developer}`,
            thumbnailUrl: THUMBNAIL_URL,
            sourceUrl: repoUrl,
            mediaType: 1,
            renderLargerThumbnail: true
          }
        }
      },
      { quoted: m, rawFont: true }
    );
  }
};
