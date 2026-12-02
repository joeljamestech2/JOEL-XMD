export default {
  command: 'setprefix',
  aliases: ['prefix'],
  category: 'owner',
  description: 'View or change the active command prefix at runtime.',
  usage: 'setprefix <new_prefix>',

  async execute({ sock, m, from, args, isOwner, config, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const nextPrefix = args[0];
    if (!nextPrefix) {
      return sock.sendMessage(
        from,
        { text: `Current prefix: ${config.PREFIX}\nUsage: ${prefix}setprefix !` },
        { quoted: m, rawFont: true }
      );
    }

    if (nextPrefix.length > 3 || /\s/.test(nextPrefix)) {
      return sock.sendMessage(
        from,
        { text: 'Prefix must be 1 to 3 non-whitespace characters.' },
        { quoted: m }
      );
    }

    config.PREFIX = nextPrefix;
    return sock.sendMessage(
      from,
      { text: `Command prefix updated to: ${config.PREFIX}` },
      { quoted: m, rawFont: true }
    );
  }
};
