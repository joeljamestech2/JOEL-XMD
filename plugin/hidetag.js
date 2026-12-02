import { getGroupContext } from '../library/group.js';

export default {
  command: 'hidetag',
  aliases: ['ht'],
  category: 'Group',
  description: 'Tag all members invisibly',

  async execute({ sock, m, from, sender, text, isGroup, isOwner }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command only works in groups.' }, { quoted: m });
    }

    const { participants, isUserAdmin } = await getGroupContext(sock, from, m, sender);
    if (!isUserAdmin && !isOwner) {
      return sock.sendMessage(from, { text: 'Group admins only.' }, { quoted: m });
    }

    const mentions = participants.map((p) => p.id);
    return sock.sendMessage(from, { text: text || 'Hello everyone!', mentions });
  }
};
