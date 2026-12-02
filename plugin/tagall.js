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
  command: 'tagall',
  aliases: ['everyone', 'all'],
  category: 'group',
  description: 'Mention all members in the group with an optional announcement.',
  usage: 'tagall [message]',

  async execute({ sock, m, from, sender, text, isGroup, isOwner }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const altJid = m.key.participantAlt || '';

    if (!isOwner && !isAdminInGroup(meta.participants, sender, altJid)) {
      return sock.sendMessage(from, { text: 'Only group admins can tag everyone.' }, { quoted: m });
    }

    const mentions = meta.participants.map((p) => p.id);
    const lines = [
      `*Tag All (${mentions.length})*`,
      text.trim() ? `\n${text.trim()}\n` : '',
      ...mentions.map((jid, i) => `${i + 1}. @${jid.split('@')[0]}`)
    ].filter((line) => line !== '');

    return sock.sendMessage(
      from,
      { text: lines.join('\n'), mentions },
      { quoted: m, rawFont: true }
    );
  }
};
