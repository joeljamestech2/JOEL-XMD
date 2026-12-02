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
  command: 'add',
  aliases: ['addmember'],
  category: 'group',
  description: 'Add a user to the current group by phone number.',
  usage: 'add <phone_number_with_country_code>',

  async execute({ sock, m, from, sender, text, isGroup, isOwner, prefix }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const botJid = sock.user?.id || '';
    const altJid = m.key.participantAlt || '';

    if (!isOwner && !isAdminInGroup(meta.participants, sender, altJid)) {
      return sock.sendMessage(from, { text: 'Only group admins can add members.' }, { quoted: m });
    }
    if (!isAdminInGroup(meta.participants, botJid)) {
      return sock.sendMessage(from, { text: 'Bot must be a group admin to add members.' }, { quoted: m });
    }

    const digits = text.replace(/\D/g, '');
    if (digits.length < 7) {
      return sock.sendMessage(
        from,
        { text: `Provide a full phone number with country code.\nUsage: ${prefix}add 255712345678` },
        { quoted: m, rawFont: true }
      );
    }

    const targetJid = `${digits}@s.whatsapp.net`;
    const res = await sock.groupParticipantsUpdate(from, [targetJid], 'add');
    const status = res?.[0]?.status;

    if (status === '403') {
      const code = await sock.groupInviteCode(from);
      return sock.sendMessage(
        from,
        { text: `Cannot add +${digits} directly due to their privacy settings.\nInvite link: https://chat.whatsapp.com/${code}` },
        { quoted: m, rawFont: true }
      );
    }

    return sock.sendMessage(
      from,
      { text: `Processed add request for +${digits} (status: ${status || 'ok'}).` },
      { quoted: m, rawFont: true }
    );
  }
};
