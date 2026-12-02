export default {
  command: 'getall',
  aliases: ['listgroups', 'allchats'],
  category: 'owner',
  description: 'List all WhatsApp groups the bot belongs to along with JIDs and member counts.',
  usage: 'getall',

  async execute({ sock, m, from, isOwner }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    try {
      const groupsObj = await sock.groupFetchAllParticipating();
      const groups = Object.values(groupsObj || {});

      if (groups.length === 0) {
        return sock.sendMessage(from, { text: 'Bot is not participating in any groups.' }, { quoted: m });
      }

      const lines = [`*Participating Groups (${groups.length})*`, ''];
      groups.slice(0, 60).forEach((g, idx) => {
        lines.push(`${idx + 1}. *${g.subject || 'Unnamed Group'}*`);
        lines.push(`   JID: ${g.id}`);
        lines.push(`   Members: ${g.participants?.length || g.size || 0}`);
      });

      if (groups.length > 60) {
        lines.push('', `...and ${groups.length - 60} more groups.`);
      }

      return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Failed to fetch groups: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
