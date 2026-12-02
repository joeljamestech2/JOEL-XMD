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

function resolveTargetJid(m, args) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant;
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) return ctx.mentionedJid[0];
  const digits = (args[0] || '').replace(/\D/g, '');
  if (digits.length >= 7) return `${digits}@s.whatsapp.net`;
  return '';
}

export default {
  command: 'kick',
  aliases: ['remove', 'out'],
  category: 'group',
  description: 'Remove a member from the current group.',
  usage: 'kick <@user|number|reply>',

  async execute({ sock, m, from, sender, args, isGroup, isOwner, prefix }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const botJid = sock.user?.id || '';
    const altJid = m.key.participantAlt || '';

    if (!isOwner && !isAdminInGroup(meta.participants, sender, altJid)) {
      return sock.sendMessage(from, { text: 'Only group admins can kick members.' }, { quoted: m });
    }
    if (!isAdminInGroup(meta.participants, botJid)) {
      return sock.sendMessage(from, { text: 'Bot must be a group admin to kick members.' }, { quoted: m });
    }

    const target = resolveTargetJid(m, args);
    if (!target) {
      return sock.sendMessage(
        from,
        { text: `Mention, reply, or pass a number.\nUsage: ${prefix}kick @user` },
        { quoted: m }
      );
    }

    if (sameUser(target, botJid)) {
      return sock.sendMessage(from, { text: 'I cannot kick myself. Use .leave instead.' }, { quoted: m });
    }
    if (meta.owner && sameUser(target, meta.owner)) {
      return sock.sendMessage(from, { text: 'Cannot kick the group creator.' }, { quoted: m });
    }

    await sock.groupParticipantsUpdate(from, [target], 'remove');
    return sock.sendMessage(
      from,
      { text: `Removed @${target.split('@')[0]} from the group.`, mentions: [target] },
      { quoted: m, rawFont: true }
    );
  }
};
