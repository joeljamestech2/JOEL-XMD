export default {
  command: 'join',
  aliases: [],
  category: 'owner',
  description: 'Join a WhatsApp group using an invite link.',
  usage: 'join <https://chat.whatsapp.com/...>',

  async execute({ sock, m, from, text, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const match = text.match(/chat\.whatsapp\.com\/([0-9A-Za-z]{20,24})/i);
    if (!match) {
      return sock.sendMessage(
        from,
        { text: `Provide a valid WhatsApp group invite link.\nUsage: ${prefix}join https://chat.whatsapp.com/XXXXXXXX` },
        { quoted: m, rawFont: true }
      );
    }

    const inviteCode = match[1];
    const groupJid = await sock.groupAcceptInvite(inviteCode);
    return sock.sendMessage(
      from,
      { text: `Joined group successfully.\nGroup JID: ${groupJid || 'Joined'}` },
      { quoted: m, rawFont: true }
    );
  }
};
