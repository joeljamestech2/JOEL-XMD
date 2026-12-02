function resolveTarget(m) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant;
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) return ctx.mentionedJid[0];
  return '';
}

async function fetchReactionUrl() {
  const wp = await fetch('https://api.waifu.pics/sfw/glomp').catch(() => null);
  if (wp?.ok) {
    const json = await wp.json().catch(() => null);
    if (json?.url) return json.url;
  }

  const nb = await fetch('https://nekos.best/api/v2/hug', {
    headers: { 'User-Agent': 'JOEL-XMD/1.0' }
  }).catch(() => null);
  if (nb?.ok) {
    const json = await nb.json().catch(() => null);
    if (json?.results?.[0]?.url) return json.results[0].url;
  }

  const og = await fetch('https://api.otakugifs.xyz/gif?reaction=hug').catch(() => null);
  if (og?.ok) {
    const json = await og.json().catch(() => null);
    if (json?.url) return json.url;
  }

  throw new Error('Reaction source unavailable.');
}

export default {
  command: 'glomp',
  aliases: [],
  category: 'reactions',
  description: 'Send an enthusiastic glomp/hug reaction.',
  usage: 'glomp [@user|reply]',

  async execute({ sock, m, from, sender }) {
    try {
      const target = resolveTarget(m);
      const url = await fetchReactionUrl();
      const imgRes = await fetch(url);
      if (!imgRes.ok) throw new Error(`Image HTTP ${imgRes.status}`);
      const buffer = Buffer.from(await imgRes.arrayBuffer());

      const senderTag = `@${sender.split('@')[0]}`;
      const caption = target
        ? `${senderTag} glomped @${target.split('@')[0]}!`
        : `${senderTag} sends a big glomp!`;
      const mentions = target ? [sender, target] : [sender];

      return sock.sendMessage(from, { image: buffer, caption, mentions }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(from, { text: `Reaction failed: ${err?.message || 'Unknown error'}` }, { quoted: m });
    }
  }
};
