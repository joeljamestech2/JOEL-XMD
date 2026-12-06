export default {
  command: 'typing',
  aliases: ['type', 'composing'],
  category: 'owner',
  description: 'Enable or disable typing presence.',
  usage: 'typing on/off',

  async execute({ sock, m, from, args, isOwner }) {
    if (!isOwner) {
      return sock.sendMessage(
        from,
        { text: '❌ Owner only command.' },
        { quoted: m }
      );
    }

    const action = (args[0] || '').toLowerCase();

    if (action === 'on') {
      global.typingEnabled = true;

      await sock.sendPresenceUpdate('composing', from);

      return sock.sendMessage(
        from,
        { text: '✅ Typing presence enabled.' },
        { quoted: m }
      );
    }

    if (action === 'off') {
      global.typingEnabled = false;

      await sock.sendPresenceUpdate('paused', from);

      return sock.sendMessage(
        from,
        { text: '❌ Typing presence disabled.' },
        { quoted: m }
      );
    }

    return sock.sendMessage(
      from,
      { text: 'Usage: .typing on/off' },
      { quoted: m }
    );
  }
};
