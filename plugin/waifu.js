async function fetchWaifuImage() {
  try {
    const res = await fetch('https://nekos.best/api/v2/waifu', {
      headers: { 'User-Agent': 'JOEL-XMD/1.0' },
      signal: AbortSignal.timeout(15000)
    });
    if (res.ok) {
      const data = await res.json();
      const item = data?.results?.[0];
      if (item?.url) {
        const imgRes = await fetch(item.url, {
          headers: { 'User-Agent': 'JOEL-XMD/1.0' },
          signal: AbortSignal.timeout(15000)
        });
        if (imgRes.ok) {
          return {
            buffer: Buffer.from(await imgRes.arrayBuffer()),
            artist: item.artist_name || ''
          };
        }
      }
    }
  } catch {
    // Fallback below
  }

  const fbRes = await fetch('https://joelxmd.vercel.app/api/images/animeimages?category=waifu', {
    headers: { 'User-Agent': 'JOEL-XMD/1.0' },
    signal: AbortSignal.timeout(15000)
  });
  if (!fbRes.ok) throw new Error(`HTTP ${fbRes.status}`);
  const ctype = fbRes.headers.get('content-type') || '';
  if (ctype.startsWith('image/')) {
    return { buffer: Buffer.from(await fbRes.arrayBuffer()), artist: '' };
  }
  const data = await fbRes.json();
  const imgUrl = data?.url || data?.result?.url || data?.image;
  if (!imgUrl) throw new Error('No anime waifu image returned.');
  const imgRes = await fetch(imgUrl, { signal: AbortSignal.timeout(15000) });
  if (!imgRes.ok) throw new Error(`Image HTTP ${imgRes.status}`);
  return { buffer: Buffer.from(await imgRes.arrayBuffer()), artist: '' };
}

export default {
  command: 'waifu',
  aliases: ['animewaifu'],
  category: 'anime',
  description: 'Fetch a random SFW anime waifu artwork.',
  usage: 'waifu',

  async execute({ sock, m, from }) {
    try {
      const { buffer, artist } = await fetchWaifuImage();
      const caption = artist ? `*Anime Waifu*\nArtist: ${artist}` : '*Anime Waifu*';
      return sock.sendMessage(from, { image: buffer, caption }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Failed to fetch waifu image: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
