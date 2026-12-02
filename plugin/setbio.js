export default {
  command: 'setbio',
  aliases: ['setabout'],
  category: 'owner',
  description: 'Update the bot WhatsApp About/bio text.',
  usage: 'setbio <new_bio>',

  async execute({ sock, m, from, text, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    if (!text.trim()) {
      return sock.sendMessage(
        from,
        { text: `Provide a new bio text.\nUsage: ${prefix}setbio Powered by JOEL-XMD` },
        { quoted: m }
      );
    }

    await sock.updateProfileStatus(text.trim());
    return sock.sendMessage(
      from,
      { text: `Bot bio updated to:\n${text.trim()}` },
      { quoted: m }
    );
  }
};
