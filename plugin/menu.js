
import moment from 'moment-timezone';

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

// Tanzania time greeting
function getTimeWish() {
  const hour = moment().tz('Africa/Dar_es_Salaam').hour();

  if (hour < 12) return '🌄 Good Morning';
  if (hour < 17) return '☀️ Good Afternoon';
  if (hour < 20) return '🌇 Good Evening';

  return '🌙 Good Night';
}

export default {
  command: 'menu',
  aliases: ['help', 'list', 'allmenu'],
  category: 'general',
  description: 'Display all loaded bot commands grouped by category.',
  usage: 'menu [category]',

  async execute({ sock, m, from, args, config, plugins, prefix }) {
    const grouped = new Map();

    for (const plugin of plugins.values()) {
      const cat = (plugin.category || 'general').toLowerCase();

      if (!grouped.has(cat)) {
        grouped.set(cat, []);
      }

      grouped.get(cat).push(plugin.command);
    }

    const filterCat = (args[0] || '').trim().toLowerCase();

    const sortedCategories = Array.from(grouped.keys()).sort((a, b) => {
      if (a === 'general') return -1;
      if (b === 'general') return 1;
      return a.localeCompare(b);
    });

    const targetCategories = filterCat
      ? sortedCategories.filter(cat => cat === filterCat)
      : sortedCategories;

    if (filterCat && targetCategories.length === 0) {
      return sock.sendMessage(
        from,
        {
          text: `Category "${filterCat}" not found.\nAvailable: ${sortedCategories.join(', ')}`
        },
        { quoted: m }
      );
    }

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
      `│ Uptime: ${botUptime}`,
      `│ Commands: ${plugins.size}`,
      `╰──────────❍`
    ].join('\n');

    const sections = targetCategories.map(cat => {
      const cmds = grouped.get(cat).slice().sort();

      const bodyLines = cmds
        .map(cmd => `│ ${prefix}${cmd}`)
        .join('\n');

      return [
        `╭─┴❍「 ${toSmallCaps(cat)} 」❍`,
        `\`\`\`${bodyLines}\`\`\``,
        `╰─┬────❍`
      ].join('\n');
    });

    const fullMenu = [
      header,
      ...sections,
      config.REPO_URL
    ].join('\n\n');

    // JOEL XMD logo
    const logoUrl =
      'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/mydata/media/joelXbot.jpg';

    // Newsletter and external preview information
    const contextInfo = {
      isForwarded: true,
      forwardingScore: 999,

      forwardedNewsletterMessageInfo: {
        newsletterJid: '120363317462952356@newsletter',
        newsletterName: 'ᴊᴏᴇʟ xᴍᴅ ʙᴏᴛ',
        serverMessageId: -1
      },

      externalAdReply: {
        title: 'ᴊᴏᴇʟ xᴅ ʙᴏᴛ',
        body: 'ᴘᴏᴡᴇʀᴇᴅ ʙʏ ʟᴏʀᴅ ᴊᴏᴇʟ',
        thumbnailUrl:
          'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/mydata/media/joelXtec.jpg',
        sourceUrl:
          'https://whatsapp.com/channel/0029Vak2PevK0IBh2pKJPp2K',
        mediaType: 1,
        renderLargerThumbnail: true
      }
    };

    // Send menu image and caption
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
      // Long menus: send image header, then complete command list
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
        { text: [...sections, config.REPO_URL].join('\n\n') },
        { quoted: m }
      );
    }

    // React after sending menu
    await sock.sendMessage(
      from,
      {
        react: {
          text: '✅',
          key: m.key
        }
      }
    );
  }
};
