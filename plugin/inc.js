export default {
  command: 'inc',
  aliases: ['inspect'],
  category: 'tools',
  description: 'Inspect a WhatsApp group via invite link or inspect the current group.',
  usage: 'inc [https://chat.whatsapp.com/...]',

  async execute({ sock, m, from, text, isGroup, prefix }) {
    const match = text.match(/chat\.whatsapp\.com\/([0-9A-Za-z]{20,24})/i);

    try {
      let info;
      if (match) {
        info = await sock.groupGetInviteInfo(match[1]);
      } else if (isGroup) {
        info = await sock.groupMetadata(from);
      } else {
        return sock.sendMessage(
          from,
          { text: `Provide a WhatsApp group invite link or run inside a group.\nUsage: ${prefix}inc https://chat.whatsapp.com/XXXXXXXX` },
          { quoted: m, rawFont: true }
        );
      }

      const created = info.creation
        ? new Date(info.creation * 1000).toISOString().split('T')[0]
        : 'Unknown';
      const ownerDigits = info.owner ? info.owner.split(':')[0].split('@')[0] : 'Unknown';
      const memberCount = info.size || info.participants?.length || 0;

      const lines = [
        '*Group Inspection*',
        `Name: ${info.subject || 'Unknown'}`,
        `JID: ${info.id || 'N/A'}`,
        `Members: ${memberCount}`,
        `Creator: ${ownerDigits !== 'Unknown' ? `+${ownerDigits}` : 'Unknown'}`,
        `Created: ${created}`,
        `Locked Settings: ${info.restrict ? 'Yes' : 'No'}`,
        `Admin-Only Chat: ${info.announce ? 'Yes' : 'No'}`,
        '',
        `Description:\n${info.desc || 'No description'}`
      ];

      return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Group inspection failed: ${err?.message || 'Invalid or revoked invite link'}` },
        { quoted: m }
      );
    }
  }
};
