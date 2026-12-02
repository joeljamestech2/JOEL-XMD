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
  command: 'tagnotadmin',
  aliases: ['members', 'tagmembers'],
  category: 'group',
  description: 'Mention all non-admin members in the current group.',
  usage: 'tagnotadmin [message]',

  async execute({ sock, m, from, sender, text, isGroup, isOwner }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const altJid = m.key.participantAlt || '';

    if (!isOwner && !isAdminInGroup(meta.participants, sender, altJid)) {
      return sock.sendMessage(from, { text: 'Only group admins can use tagnotadmin.' }, { quoted: m });
    }

    const members = meta.participants.filter((p) => !p.admin).map((p) => p.id);
    if (members.length === 0) {
      return sock.sendMessage(from, { text: 'All members in this group are admins.' }, { quoted: m });
    }

    const lines = [
      `*Non-Admin Members (${members.length})*`,
      text.trim() ? `\n${text.trim()}\n` : '',
      ...members.map((jid, i) => `${i + 1}. @${jid.split('@')[0]}`)
    ].filter((line) => line !== '');

    return sock.sendMessage(
      from,
      { text: lines.join('\n'), mentions: members },
      { quoted: m, rawFont: true }
    );
  }
};
