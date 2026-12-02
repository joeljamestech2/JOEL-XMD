function resolveTargetJid(m, args, sender) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant;
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) return ctx.mentionedJid[0];
  const digits = (args[0] || '').replace(/\D/g, '');
  if (digits.length >= 7) return `${digits}@s.whatsapp.net`;
  return sender;
}

export default {
  command: 'getbio',
  aliases: ['bio', 'getstatus'],
  category: 'group',
  description: 'Fetch the WhatsApp About/bio text of a mentioned, replied, or specified user.',
  usage: 'getbio [@user|number|reply]',

  async execute({ sock, m, from, sender, args }) {
    const target = resolveTargetJid(m, args, sender);
    const digits = target.split(':')[0].split('@')[0];

    try {
      const res = await sock.fetchStatus(target);
      const item = Array.isArray(res) ? res[0] : res;
      const bioText = item?.status?.status || item?.status || '';
      const setAt = item?.status?.setAt
        ? new Date(item.status.setAt).toISOString().split('T')[0]
        : '';

      if (!bioText) {
        return sock.sendMessage(
          from,
          { text: `Bio for @${digits} is private or empty.`, mentions: [target] },
          { quoted: m, rawFont: true }
        );
      }

      const lines = [
        `*Bio for @${digits}*`,
        bioText,
        setAt ? `Updated: ${setAt}` : ''
      ].filter(Boolean);

      return sock.sendMessage(
        from,
        { text: lines.join('\n'), mentions: [target] },
        { quoted: m, rawFont: true }
      );
    } catch {
      return sock.sendMessage(
        from,
        { text: `Could not fetch bio for @${digits} (privacy settings).`, mentions: [target] },
        { quoted: m, rawFont: true }
      );
    }
  }
};
