function sameUser(a, b) {
  if (!a || !b) return false;
  const da = a.split(':')[0].split('@')[0];
  const db = b.split(':')[0].split('@')[0];
  return a === b || (da && db && da === db);
}

function isAdminInGroup(participants, jid) {
  const p = (participants || []).find(
    (item) => sameUser(item.id, jid) || sameUser(item.jid, jid) || sameUser(item.phoneNumber, jid)
  );
  return Boolean(p && (p.admin === 'admin' || p.admin === 'superadmin'));
}

export default {
  command: 'kickall',
  aliases: ['removeall'],
  category: 'group',
  description: 'Remove all non-admin members from the group (requires confirm).',
  usage: 'kickall confirm',

  async execute({ sock, m, from, sender, args, isGroup, isOwner, prefix }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const botJid = sock.user?.id || '';

    if (!isOwner && (!meta.owner || !sameUser(sender, meta.owner))) {
      return sock.sendMessage(from, { text: 'Only the bot owner or group creator can run kickall.' }, { quoted: m });
    }
    if (!isAdminInGroup(meta.participants, botJid)) {
      return sock.sendMessage(from, { text: 'Bot must be a group admin.' }, { quoted: m });
    }

    const targets = meta.participants
      .filter((p) => !p.admin && !sameUser(p.id, botJid) && !sameUser(p.id, sender))
      .map((p) => p.id);

    if (targets.length === 0) {
      return sock.sendMessage(from, { text: 'No non-admin members to remove.' }, { quoted: m });
    }

    if ((args[0] || '').toLowerCase() !== 'confirm') {
      return sock.sendMessage(
        from,
        { text: `This will remove ${targets.length} non-admin member(s).\nRun ${prefix}kickall confirm to proceed.` },
        { quoted: m }
      );
    }

    for (let i = 0; i < targets.length; i += 10) {
      const batch = targets.slice(i, i + 10);
      await sock.groupParticipantsUpdate(from, batch, 'remove');
    }

    return sock.sendMessage(
      from,
      { text: `Removed ${targets.length} non-admin member(s) from the group.` },
      { quoted: m }
    );
  }
};
