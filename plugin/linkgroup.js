function sameUser(a, b) {
  if (!a || !b) return false;
  const da = a.split(':')[0].split('@')[0];
  const db = b.split(':')[0].split('@')[0];
  return a === b || (da && db && da === db);
}

function isAdminInGroup(participants, jid, alt = '') {
  const p = (participants || []).find(
    (item) =>
      sameUser(item.id, jid) ||
      sameUser(item.jid, jid) ||
      sameUser(item.phoneNumber, jid) ||
      (alt && (sameUser(item.id, alt) || sameUser(item.phoneNumber, alt)))
  );
  return Boolean(p && (p.admin === 'admin' || p.admin === 'superadmin'));
}

export default {
  command: 'linkgroup',
  aliases: ['link', 'grouplink', 'invite'],
  category: 'group',
  description: 'Get or reset the WhatsApp group invite link.',
  usage: 'linkgroup [reset]',

  async execute({ sock, m, from, sender, args, isGroup, isOwner }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const botJid = sock.user?.id || '';
    const altJid = m.key.participantAlt || '';

    if (!isAdminInGroup(meta.participants, botJid)) {
      return sock.sendMessage(from, { text: 'Bot must be a group admin to fetch the invite link.' }, { quoted: m });
    }

    if ((args[0] || '').toLowerCase() === 'reset') {
      if (!isOwner && !isAdminInGroup(meta.participants, sender, altJid)) {
        return sock.sendMessage(from, { text: 'Only group admins can reset the invite link.' }, { quoted: m });
      }
      const newCode = await sock.groupRevokeInvite(from);
      return sock.sendMessage(
        from,
        { text: `*Group Invite Link Reset*\nhttps://chat.whatsapp.com/${newCode}` },
        { quoted: m, rawFont: true }
      );
    }

    const code = await sock.groupInviteCode(from);
    return sock.sendMessage(
      from,
      { text: `*${meta.subject} Invite Link*\nhttps://chat.whatsapp.com/${code}` },
      { quoted: m, rawFont: true }
    );
  }
};
