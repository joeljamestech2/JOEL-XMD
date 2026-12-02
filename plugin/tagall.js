import { getGroupContext } from '../library/group.js';

export default {
  command: 'tagall',
  aliases: ['everyone'],
  category: 'Group',
  description: 'Mention all group members',

  async execute({ sock, m, from, sender, text, isGroup, isOwner }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command only works in groups.' }, { quoted: m });
    }

    const { metadata, participants, isUserAdmin } = await getGroupContext(sock, from, m, sender);
    if (!isUserAdmin && !isOwner) {
      return sock.sendMessage(from, { text: 'Group admins only.' }, { quoted: m });
    }

    const mentions = participants.map((p) => p.id);
    const header = text ? `*${text}*\n\n` : `*Attention Everyone (${metadata.subject})*\n\n`;
    const body = participants
      .map((p, i) => `${i + 1}. @${p.id.split('@')[0]}`)
      .join('\n');

    return sock.sendMessage(from, { text: header + body, mentions }, { quoted: m });
  }
};
