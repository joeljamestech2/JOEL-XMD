const THUMBNAIL_URL =
  'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/library/amessg.jpeg';
const FORWARDED_NEWSLETTER_JID = '120363414778680194@newsletter';

export default {
  command: 'allcmds',
  aliases: ['cmdlist', 'commands'],
  category: 'owner',
  description: 'List every loaded command with its category and usage.',
  usage: 'allcmds [category]',

  async execute({ sock, m, from, args, isOwner, plugins, prefix, config }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const filter = args.join(' ').trim().toLowerCase();
    const list = Array.from(plugins.values())
      .filter((p) => !filter || (p.category || 'general').toLowerCase() === filter)
      .sort((a, b) => a.command.localeCompare(b.command));

    if (list.length === 0) {
      return sock.sendMessage(
        from,
        { text: `No commands found for category "${filter}".` },
        { quoted: m }
      );
    }

    const botName = config?.BOT_NAME || 'JOEL-XMD';
    const developer = config?.DEVELOPER || 'joeljamestech';
    const repoUrl = config?.REPO_URL || 'https://github.com/joeljamestech2/JOEL-XMD';

    const lines = [
      `╭─❍「 ${botName} COMMANDS 」❍`,
      `│ *📦 total: ${list.length}`,
      `│ *🔍 filter: ${filter || 'all'}`,
      `│ *👑 prefix: ${prefix}`,
      `╰─────❍`,
      ''
    ];

    for (const p of list) {
      const cat = (p.category || 'general').toLowerCase();
      lines.push(`│ • ${prefix}${p.command} [${cat}]`);
    }

    lines.push('╰─────❍');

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
            title: `${botName} — ALL COMMANDS (${list.length})`,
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
