function resolveTargetJid(m, args) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant;
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) {
    return ctx.mentionedJid[0];
  }
  const digits = (args[0] || '').replace(/\D/g, '');
  if (digits.length >= 7) {
    return `${digits}@s.whatsapp.net`;
  }
  return '';
}

export default {
  command: 'unblock',
  aliases: [],
  category: 'owner',
  description: 'Unblock a user by reply, mention, or phone number.',
  usage: 'unblock <@user|number|reply>',

  async execute({ sock, m, from, args, isOwner, isGroup, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    let targetJid = resolveTargetJid(m, args);
    if (!targetJid && !isGroup) {
      targetJid = from;
    }

    if (!targetJid) {
      return sock.sendMessage(
        from,
        { text: `Specify a user to unblock.\nUsage: ${prefix}unblock 255712345678 or reply to a message.` },
        { quoted: m, rawFont: true }
      );
    }

    const targetDigits = targetJid.split(':')[0].split('@')[0];
    await sock.updateBlockStatus(targetJid, 'unblock');
    return sock.sendMessage(
      from,
      { text: `Unblocked @${targetDigits}`, mentions: [targetJid] },
      { quoted: m, rawFont: true }
    );
  }
};
