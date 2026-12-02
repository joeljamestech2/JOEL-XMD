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

    const lines = [
      `*${config.BOT_NAME} All Commands (${list.length})*`,
      filter ? `Filter: ${filter}` : 'Showing all loaded commands',
      ''
    ];

    for (const p of list) {
      const cat = (p.category || 'general').toLowerCase();
      lines.push(`• ${prefix}${p.command} [${cat}]`);
    }

    return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
  }
};
