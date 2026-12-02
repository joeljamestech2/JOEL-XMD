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
  command: 'setdesc',
  aliases: ['setdescription', 'setgcinfo'],
  category: 'group',
  description: 'Update the WhatsApp group description.',
  usage: 'setdesc <description>',

  async execute({ sock, m, from, sender, text, isGroup, isOwner, prefix }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const botJid = sock.user?.id || '';
    const altJid = m.key.participantAlt || '';

    if (!isOwner && !isAdminInGroup(meta.participants, sender, altJid)) {
      return sock.sendMessage(from, { text: 'Only group admins can update the description.' }, { quoted: m });
    }
    if (!isAdminInGroup(meta.participants, botJid)) {
      return sock.sendMessage(from, { text: 'Bot must be a group admin to update the description.' }, { quoted: m });
    }

    const desc = text.trim();
    if (!desc) {
      return sock.sendMessage(
        from,
        { text: `Provide a new group description.\nUsage: ${prefix}setdesc Welcome! No spam.` },
        { quoted: m }
      );
    }

    await sock.groupUpdateDescription(from, desc);
    return sock.sendMessage(from, { text: 'Group description updated successfully.' }, { quoted: m });
  }
};
