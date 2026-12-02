export default {
  command: 'mode',
  aliases: ['setmode'],
  category: 'owner',
  description: 'Switch bot access mode between public and private.',
  usage: 'mode <public|private>',

  async execute({ sock, m, from, args, isOwner, config, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const nextMode = (args[0] || '').toLowerCase();
    if (!nextMode) {
      return sock.sendMessage(
        from,
        { text: `Current mode: *${config.MODE}*\nUsage: ${prefix}mode public | ${prefix}mode private` },
        { quoted: m }
      );
    }

    if (nextMode !== 'public' && nextMode !== 'private') {
      return sock.sendMessage(
        from,
        { text: `Invalid mode "${nextMode}". Choose *public* or *private*.` },
        { quoted: m }
      );
    }

    config.MODE = nextMode;
    return sock.sendMessage(
      from,
      { text: `Bot mode updated to *${config.MODE}*.` },
      { quoted: m }
    );
  }
};
