function extractDigits(m, args) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant.split(':')[0].split('@')[0];
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) {
    return ctx.mentionedJid[0].split(':')[0].split('@')[0];
  }
  return (args.join('') || '').replace(/\D/g, '');
}

export default {
  command: 'pair',
  aliases: ['paircode', 'getpair'],
  category: 'owner',
  description: 'Request a WhatsApp pairing code via configured pairing API or inspect session status.',
  usage: 'pair <phone_number>',

  async execute({ sock, m, from, args, isOwner, config, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const digits = extractDigits(m, args);
    if (digits.length < 7) {
      return sock.sendMessage(
        from,
        { text: `Provide a valid phone number with country code.\nUsage: ${prefix}pair 255712345678` },
        { quoted: m, rawFont: true }
      );
    }

    const pairApi = config.PAIR_API_URL || process.env.PAIR_API_URL || '';
    if (pairApi) {
      try {
        const sep = pairApi.includes('?') ? '&' : '?';
        const res = await fetch(`${pairApi}${sep}number=${encodeURIComponent(digits)}`, {
          headers: { 'User-Agent': 'JOEL-XMD/1.0' },
          signal: AbortSignal.timeout(20000)
        });
        if (!res.ok) throw new Error(`Pairing API HTTP ${res.status}`);
        const data = await res.json();
        const code = data.code || data.pairingCode || data.result?.code || '';
        if (!code) throw new Error('Pairing code not returned by pairing API');
        const formatted = code.includes('-') ? code : code.match(/.{1,4}/g)?.join('-') || code;

        return sock.sendMessage(
          from,
          {
            text: `*Pairing Code Generated*\nNumber: +${digits}\nCode: *${formatted}*\n\nEnter in WhatsApp -> Linked Devices -> Link with phone number`
          },
          { quoted: m, rawFont: true }
        );
      } catch (err) {
        return sock.sendMessage(
          from,
          { text: `Pairing request failed: ${err?.message || 'Unknown error'}` },
          { quoted: m }
        );
      }
    }

    if (!sock.authState?.creds?.registered) {
      try {
        const code = await sock.requestPairingCode(digits);
        const formatted = code?.match(/.{1,4}/g)?.join('-') || code;
        return sock.sendMessage(
          from,
          { text: `*Pairing Code*\nNumber: +${digits}\nCode: *${formatted}*` },
          { quoted: m, rawFont: true }
        );
      } catch (err) {
        return sock.sendMessage(
          from,
          { text: `Pairing code failed: ${err?.message || 'Unknown error'}` },
          { quoted: m }
        );
      }
    }

    return sock.sendMessage(
      from,
      {
        text: [
          `This session is already paired as: ${(sock.user?.id || '').split(':')[0]}`,
          `To generate fresh pairing codes for +${digits}, set PAIR_API_URL in environment variables or use your pairing portal.`
        ].join('\n')
      },
      { quoted: m, rawFont: true }
    );
  }
};
