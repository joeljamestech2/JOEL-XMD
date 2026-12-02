const FALLBACK_ROASTS = [
  "You're the reason the gene pool needs a lifeguard.",
  "You bring everyone so much joy... when you leave the group chat.",
  "I'd agree with you, but then we'd both be wrong.",
  "Your secrets are always safe with me. I never even listen when you tell me them.",
  "You have the Wi-Fi signal strength of a potato in a microwave.",
  "You're not stupid; you just have bad luck thinking.",
  "If you were a spice, you'd be flour.",
  "You're like a software update at 2 AM — nobody asked for it and it still slows everything down."
];

function resolveTarget(m, args, sender) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant;
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) return ctx.mentionedJid[0];
  const digits = (args[0] || '').replace(/\D/g, '');
  if (digits.length >= 7) return `${digits}@s.whatsapp.net`;
  return sender;
}

export default {
  command: 'roast',
  aliases: ['burn'],
  category: 'games+fun',
  description: 'Send a playful roast to a mentioned or replied user.',
  usage: 'roast [@user|reply]',

  async execute({ sock, m, from, sender, args }) {
    const target = resolveTarget(m, args, sender);
    const tag = `@${target.split('@')[0]}`;

    let roastLine = '';
    try {
      const prompt = 'Give one short, clever, lighthearted, PG-13 playful roast in 1-2 sentences. Output only the roast line.';
      const res = await fetch(`https://joelxmd.vercel.app/api/ai/gemini?text=${encodeURIComponent(prompt)}`);
      if (res.ok) {
        const json = await res.json();
        roastLine = json?.result?.data?.response?.trim() || '';
      }
    } catch {
      roastLine = '';
    }

    if (!roastLine) {
      roastLine = FALLBACK_ROASTS[Math.floor(Math.random() * FALLBACK_ROASTS.length)];
    }

    return sock.sendMessage(
      from,
      { text: `${tag} ${roastLine}`, mentions: [target] },
      { quoted: m, rawFont: true }
    );
  }
};
