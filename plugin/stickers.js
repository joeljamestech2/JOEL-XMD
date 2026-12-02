async function findStickerSources(query) {
  const urls = [];

  try {
    const ovRes = await fetch(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(`${query} sticker`)}&page_size=8`,
      { signal: AbortSignal.timeout(12000) }
    );
    if (ovRes.ok) {
      const json = await ovRes.json();
      for (const item of json?.results || []) {
        if (item?.url && /^https?:\/\//.test(item.url)) urls.push(item.url);
      }
    }
  } catch {
    // Fallback to Wikimedia Commons
  }

  if (urls.length < 3) {
    try {
      const wUrl =
        `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}` +
        `&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url&format=json`;
      const wRes = await fetch(wUrl, {
        headers: { 'User-Agent': 'JOEL-XMD-Bot/1.0' },
        signal: AbortSignal.timeout(12000)
      });
      if (wRes.ok) {
        const json = await wRes.json();
        for (const page of Object.values(json?.query?.pages || {})) {
          const u = page?.imageinfo?.[0]?.url;
          if (u && /\.(png|jpe?g|webp)$/i.test(u)) urls.push(u);
        }
      }
    } catch {
      // Ignore secondary lookup error
    }
  }

  return [...new Set(urls)];
}

async function toWebpSticker(imageUrl) {
  const convertedUrl = `https://wsrv.nl/?url=${encodeURIComponent(imageUrl)}&w=512&h=512&fit=contain&output=webp`;
  const res = await fetch(convertedUrl, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) return null;
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 100 || buf.slice(0, 4).toString() !== 'RIFF') return null;
  return buf;
}

export default {
  command: 'stickers',
  aliases: ['stickersearch', 'stsearch'],
  category: 'search',
  description: 'Search stickers by keyword and send ready-to-use WhatsApp WebP stickers.',
  usage: 'stickers <query>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a sticker search keyword.\nUsage: ${prefix}stickers cute cat` },
        { quoted: m }
      );
    }

    try {
      await sock.sendMessage(from, { text: `Searching stickers for "${query}"...` }, { quoted: m });
      const candidates = await findStickerSources(query);
      if (candidates.length === 0) {
        return sock.sendMessage(from, { text: `No stickers found for "${query}".` }, { quoted: m });
      }

      let sent = 0;
      for (const candidate of candidates.slice(0, 6)) {
        if (sent >= 3) break;
        const webp = await toWebpSticker(candidate).catch(() => null);
        if (!webp) continue;
        await sock.sendMessage(from, { sticker: webp }, { quoted: m });
        sent += 1;
      }

      if (sent === 0) {
        throw new Error('Matching sticker assets could not be converted.');
      }
      return null;
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Sticker search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
