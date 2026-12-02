function resolveTargetJid(m, args, sender) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant;
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) {
    return ctx.mentionedJid[0];
  }
  const digits = (args[0] || '').replace(/\D/g, '');
  if (digits.length >= 7) {
    return `${digits}@s.whatsapp.net`;
  }
  return sender;
}

export default {
  command: 'profile',
  aliases: ['whois', 'pp'],
  category: 'tools',
  description: 'Fetch WhatsApp profile photo, bio status, and JID for a user.',
  usage: 'profile [@user|number|reply]',

  async execute({ sock, m, from, sender, args }) {
    const targetJid = resolveTargetJid(m, args, sender);
    const digits = targetJid.split(':')[0].split('@')[0];

    let ppUrl = '';
    try {
      ppUrl = await sock.profilePictureUrl(targetJid, 'image');
    } catch {
      ppUrl = '';
    }

    let bioText = 'Private / Not available';
    try {
      const statusInfo = await sock.fetchStatus(targetJid);
      const val = Array.isArray(statusInfo) ? statusInfo[0]?.status?.status : statusInfo?.status;
      if (val) bioText = val;
    } catch {
      // Ignore hidden status errors
    }

    const caption = [
      `*WhatsApp Profile*`,
      `User: @${digits}`,
      `Number: +${digits}`,
      `JID: ${targetJid}`,
      `Bio: ${bioText}`
    ].join('\n');

    if (ppUrl) {
      try {
        const res = await fetch(ppUrl);
        if (res.ok) {
          const buffer = Buffer.from(await res.arrayBuffer());
          return sock.sendMessage(
            from,
            { image: buffer, caption, mentions: [targetJid] },
            { quoted: m, rawFont: true }
          );
        }
      } catch {
        // Fallback to text if image fetch fails
      }
    }

    return sock.sendMessage(
      from,
      { text: caption, mentions: [targetJid] },
      { quoted: m, rawFont: true }
    );
  }
};
