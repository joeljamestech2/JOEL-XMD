function resolveTarget(m) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant;
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) return ctx.mentionedJid[0];
  return '';
}

async function fetchReactionUrl() {
  const wp = await fetch('https://api.waifu.pics/sfw/cringe').catch(() => null);
  if (wp?.ok) {
    const json = await wp.json().catch(() => null);
    if (json?.url) return json.url;
  }

  const og = await fetch('https://api.otakugifs.xyz/gif?reaction=facepalm').catch(() => null);
  if (og?.ok) {
    const json = await og.json().catch(() => null);
    if (json?.url) return json.url;
  }

  throw new Error('Reaction source unavailable.');
}

export default {
  command: 'cringe',
  aliases: ['facepalm'],
  category: 'reactions',
  description: 'Send a cringe anime reaction.',
  usage: 'cringe [@user|reply]',

  async execute({ sock, m, from, sender }) {
    try {
      const target = resolveTarget(m);
      const url = await fetchReactionUrl();
      const imgRes = await fetch(url);
      if (!imgRes.ok) throw new Error(`Image HTTP ${imgRes.status}`);
      const buffer = Buffer.from(await imgRes.arrayBuffer());

      const senderTag = `@${sender.split('@')[0]}`;
      const caption = target
        ? `${senderTag} cringed at @${target.split('@')[0]}.`
        : `${senderTag} is cringing...`;
      const mentions = target ? [sender, target] : [sender];

      return sock.sendMessage(from, { image: buffer, caption, mentions }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(from, { text: `Reaction failed: ${err?.message || 'Unknown error'}` }, { quoted: m });
    }
  }
};
