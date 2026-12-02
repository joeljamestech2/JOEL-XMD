export default {
  command: 'setprefix',
  aliases: ['prefix'],
  category: 'Owner',
  description: 'Change command prefix at runtime',

  async execute({ sock, m, from, args, isOwner, config }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const nextPrefix = args[0];
    if (!nextPrefix) {
      return sock.sendMessage(
        from,
        { text: `Current prefix: *${config.PREFIX}*\nUsage: ${config.PREFIX}setprefix !` },
        { quoted: m }
      );
    }

    config.PREFIX = nextPrefix;
    return sock.sendMessage(
      from,
      { text: `Prefix changed to *${nextPrefix}*` },
      { quoted: m }
    );
  }
};
