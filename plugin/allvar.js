import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'owner_settings.json');
const EDITABLE_KEYS = new Set(['BOT_NAME', 'OWNER_NAME', 'PREFIX', 'MODE']);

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

export default {
  command: 'allvar',
  aliases: ['env', 'getvars', 'configvars'],
  category: 'owner',
  description: 'View non-secret bot configuration variables or update runtime bot variables.',
  usage: 'allvar [set <BOT_NAME|OWNER_NAME|PREFIX|MODE> <value>]',

  async execute({ sock, m, from, args, isOwner, config, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const botName = config?.BOT_NAME || 'JOEL-XMD';
    const developer = config?.DEVELOPER || 'joeljamestech';
    const repoUrl = config?.REPO_URL || 'https://github.com/joeljamestech2/JOEL-XMD';

    const action = (args[0] || '').toLowerCase();
    if (action === 'set') {
      const key = (args[1] || '').toUpperCase();
      const val = args.slice(2).join(' ').trim();
      if (!EDITABLE_KEYS.has(key) || !val) {
        return sock.sendMessage(
          from,
          {
            text: `Allowed keys: ${Array.from(EDITABLE_KEYS).join(', ')}\nUsage: ${prefix}allvar set PREFIX !`
          },
          { quoted: m, rawFont: true }
        );
      }

      if (key === 'MODE' && !['public', 'private'].includes(val.toLowerCase())) {
        return sock.sendMessage(from, { text: 'MODE must be either "public" or "private".' }, { quoted: m });
      }

      const nextVal = key === 'MODE' ? val.toLowerCase() : val;
      config[key] = nextVal;
      const settings = loadSettings();
      settings.vars = { ...(settings.vars || {}), [key]: nextVal };
      saveSettings(settings);

      const updateText = [
        `╭─❍「 ${botName} CONFIG UPDATED 」❍`,
        `│ *⚙️ key: ${key}`,
        `│ *✅ value: ${nextVal}`,
        `╰─────❍`
      ].join('\n');

      return sock.sendMessage(
        from,
        {
          text: updateText,
          contextInfo: {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
              newsletterJid: FORWARDED_NEWSLETTER_JID,
              newsletterName: botName,
              serverMessageId: 1
            },
            externalAdReply: {
              title: `${botName} — CONFIG UPDATED`,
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

    const settings = loadSettings();
    const lines = [
      `╭─❍「 ${botName} VARIABLES 」❍`,
      `│ *🤖 bot name: ${botName}`,
      `│ *👑 owner name: ${config.OWNER_NAME}`,
      `│ *📞 owner number: ${config.OWNER_NUMBER || 'Not set'}`,
      `│ *🔗 pairing number: ${config.PAIRING_NUMBER || 'Not set'}`,
      `│ *⌨️ prefix: ${config.PREFIX}`,
      `│ *🌐 mode: ${config.MODE}`,
      `│ *📂 session dir: ${config.SESSION_DIR || './session'}`,
      `│ *🔑 gemini api key: ${process.env.GEMINI_API_KEY ? 'Configured (hidden)' : 'Not set'}`,
      `╰─────❍`,
      '',
      `╭─❍「 AUTOMATION TOGGLES 」❍`,
      `│ *📵 anticall: ${String(settings.anticall || 'off').toUpperCase()}`,
      `│ *📝 autobio: ${settings.autobio ? 'ON' : 'OFF'}`,
      `│ *✍️ autotyping: ${settings.autotyping ? 'ON' : 'OFF'}`,
      `│ *🎙️ autorecording: ${settings.autorecording ? 'ON' : 'OFF'}`,
      `│ *❤️ autostatus like: ${settings.autostatusLike ? 'ON' : 'OFF'}`,
      `│ *🟢 always online: ${settings.alwaysonline ? 'ON' : 'OFF'}`,
      `│ *👁️ autoread: ${settings.autoread ? 'ON' : 'OFF'}`,
      `│ *👀 autosview: ${settings.autosview ? 'ON' : 'OFF'}`,
      `│ *🗑️ antidelete: ${String(settings.antidelete || 'off').toUpperCase()}`,
      `╰─────❍`,
      `> *Edit runtime config:* ${prefix}allvar set <KEY> <VALUE>`
    ];

    return sock.sendMessage(
      from,
      {
        text: lines.join('\n'),
        contextInfo: {
          forwardingScore: 999,
          isForwarded: true,
          forwardedNewsletterMessageInfo: {
            newsletterJid: FORWARDED_NEWSLETTER_JID,
            newsletterName: botName,
            serverMessageId: 1
          },
          externalAdReply: {
            title: `${botName} — ALL VARIABLES`,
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
