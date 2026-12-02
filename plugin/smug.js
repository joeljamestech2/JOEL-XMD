function resolveTarget(m) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant;
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) return ctx.mentionedJid[0];
  return '';
}

async function fetchReactionUrl() {
  const og = await fetch('https://api.otakugifs.xyz/gif?reaction=smug').catch(() => null);
  if (og?.ok) {
    const json = await og.json().catch(() => null);
    if (json?.url) return json.url;
  }

  const nb = await fetch('https://nekos.best/api/v2/smug', {
    headers: { 'User-Agent': 'JOEL-XMD/1.0' }
  }).catch(() => null);
  if (nb?.ok) {
    const json = await nb.json().catch(() => null);
    if (json?.results?.[0]?.url) return json.results[0].url;
  }

  throw new Error('Reaction source unavailable.');
}

export default {
  command: 'smug',
  aliases: [],
  category: 'reactions',
  description: 'Send a smug anime reaction.',
  usage: 'smug [@user|reply]',

  async execute({ sock, m, from, sender }) {
    try {
      const target = resolveTarget(m);
      const url = await fetchReactionUrl();
      const imgRes = await fetch(url);
      if (!imgRes.ok) throw new Error(`Image HTTP ${imgRes.status}`);
      const buffer = Buffer.from(await imgRes.arrayBuffer());

      const senderTag = `@${sender.split('@')[0]}`;
      const caption = target
        ? `${senderTag} gives @${target.split('@')[0]} a smug look.`
        : `${senderTag} is looking smug.`;
      const mentions = target ? [sender, target] : [sender];

      return sock.sendMessage(from, { image: buffer, caption, mentions }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(from, { text: `Reaction failed: ${err?.message || 'Unknown error'}` }, { quoted: m });
    }
  }
};
