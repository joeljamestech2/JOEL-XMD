export default {
  command: 'mode',
  aliases: [],
  category: 'Owner',
  description: 'Switch bot mode between public and private',

  async execute({ sock, m, from, args, isOwner, config, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const next = (args[0] || '').toLowerCase();
    if (next !== 'public' && next !== 'private') {
      return sock.sendMessage(
        from,
        { text: `Current mode: *${config.MODE}*\nUsage: ${prefix}mode public|private` },
        { quoted: m }
      );
    }

    config.MODE = next;
    return sock.sendMessage(from, { text: `Bot mode set to *${next}*.` }, { quoted: m });
  }
};
