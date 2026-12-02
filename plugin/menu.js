
const SMALL_CAPS_MAP = {
  a: 'ᴀ', b: 'ʙ', c: 'ᴄ', d: 'ᴅ', e: 'ᴇ', f: 'ғ', g: 'ɢ',
  h: 'ʜ', i: 'ɪ', j: 'ᴊ', k: 'ᴋ', l: 'ʟ', m: 'ᴍ', n: 'ɴ',
  o: 'ᴏ', p: 'ᴘ', q: 'ǫ', r: 'ʀ', s: 's', t: 'ᴛ', u: 'ᴜ',
  v: 'ᴠ', w: 'ᴡ', x: 'x', y: 'ʏ', z: 'ᴢ'
};

function toSmallCaps(text) {
  return String(text)
    .toLowerCase()
    .split('')
    .map(ch => SMALL_CAPS_MAP[ch] || ch)
    .join('');
}

// Format uptime as HH:MM:SS
function formatUptime(seconds) {
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  const secs = Math.floor(seconds % 60);

  return [
    String(hrs).padStart(2, '0'),
    String(mins).padStart(2, '0'),
    String(secs).padStart(2, '0')
  ].join(':');
}

// Tanzania time greeting (no external dependency)
function getTimeWish() {
  const hour = Number(
    new Intl.DateTimeFormat('en-US', {
      timeZone: 'Africa/Dar_es_Salaam',
      hour: '2-digit',
      hourCycle: 'h23'
    }).format(new Date())
  );

  if (hour < 12) return '🌄 Good Morning';
  if (hour < 17) return '☀️ Good Afternoon';
  if (hour < 20) return '🌇 Good Evening';

  return '🌙 Good Night';
}

export default {
  command: 'menu',
  aliases: ['help', 'list', 'allmenu'],
  category: 'Core',
  description: 'Display all loaded bot commands grouped by category',

  async execute({ sock, m, from, sender, prefix, config, plugins }) {
    const grouped = new Map();

    for (const plugin of plugins.values()) {
      const cat = (plugin.category || 'General').toLowerCase();

      if (!grouped.has(cat)) {
        grouped.set(cat, []);
      }

      grouped.get(cat).push(plugin);
    }

    const sortedCategories = [...grouped.keys()].sort((a, b) => {
      if (a === 'general') return -1;
      if (b === 'general') return 1;
      return a.localeCompare(b);
    });

    const pushName = m.pushName || 'User';
    const botUptime = formatUptime(process.uptime());
    const timewisher = getTimeWish();

    const header = [
      `╭─❍「 *${config.BOT_NAME}* 」❍`,
      `│ ${timewisher}`,
      `│ User: ${pushName}`,
      `│ Owner: ${config.OWNER_NAME}`,
      `│ Prefix: ${prefix}`,
      `│ Mode: ${config.MODE}`,
      `│ Font: ${sender || 'Default'}`,
      `│ Uptime: ${botUptime}`,
      `│ Commands: ${plugins.size}`,
      `╰──────────❍`
    ].join('\n');

    const sections = sortedCategories.map(cat => {
      const cmds = grouped.get(cat)
        .slice()
        .sort((a, b) => (a.command || '').localeCompare(b.command || ''));

      const bodyLines = cmds.map(plugin => {
        return `│ ${prefix}${plugin.command}${plugin.description ? ` — ${plugin.description}` : ''}`;
      }).join('\n');

      return [
        `╭─┴❍「 ${toSmallCaps(cat)} 」❍`,
        bodyLines,
        `╰─┬────❍`
      ].join('\n');
    });

    const repo = config.REPO_URL || '';

    const fullMenu = [
      header,
      ...sections,
      repo
    ].filter(Boolean).join('\n\n');

    const logoUrl =
      'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/mydata/media/joelXbot.jpg';

    const contextInfo = {
      isForwarded: true,
      forwardingScore: 999,

      forwardedNewsletterMessageInfo: {
        newsletterJid: '120363317462952356@newsletter',
        newsletterName: 'ᴊᴏᴇʟ xᴍᴅ ʙᴏᴛ',
        serverMessageId: -1
      },

      externalAdReply: {
        title: 'ᴊᴏᴇʟ xᴍᴅ ʙᴏᴛ',
        body: 'ᴘᴏᴡᴇʀᴇᴅ ʙʏ ʟᴏʀᴅ ᴊᴏᴇʟ',
        thumbnailUrl:
          'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/mydata/media/joelXtec.jpg',
        sourceUrl:
          'https://whatsapp.com/channel/0029Vak2PevK0IBh2pKJPp2K',
        mediaType: 1,
        renderLargerThumbnail: true
      }
    };

    try {
      if (fullMenu.length <= 1024) {
        await sock.sendMessage(
          from,
          {
            image: { url: logoUrl },
            caption: fullMenu,
            contextInfo
          },
          { quoted: m }
        );
      } else {
        await sock.sendMessage(
          from,
          {
            image: { url: logoUrl },
            caption: header,
            contextInfo
          },
          { quoted: m }
        );

        await sock.sendMessage(
          from,
          { text: [...sections, repo].filter(Boolean).join('\n\n') },
          { quoted: m }
        );
      }
    } catch (error) {
      console.error('Menu image error:', error);

      await sock.sendMessage(
        from,
        { text: fullMenu },
        { quoted: m }
      );
    }

    await sock.sendMessage(from, {
      react: {
        text: '✅',
        key: m.key
      }
    });
  }
};
