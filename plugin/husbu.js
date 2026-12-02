async function fetchHusbuImage() {
  try {
    const res = await fetch('https://nekos.best/api/v2/husbando', {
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

  const fbRes = await fetch(
    'https://safebooru.org/index.php?page=dapi&s=post&q=index&json=1&tags=1boy+solo+rating:general&limit=25',
    { headers: { 'User-Agent': 'JOEL-XMD/1.0' }, signal: AbortSignal.timeout(15000) }
  );
  if (!fbRes.ok) throw new Error(`HTTP ${fbRes.status}`);
  const posts = await fbRes.json();
  const valid = (Array.isArray(posts) ? posts : []).filter((p) => p?.file_url);
  if (valid.length === 0) throw new Error('No anime husbu image returned.');
  const pick = valid[Math.floor(Math.random() * valid.length)];
  const imgRes = await fetch(pick.file_url, {
    headers: { 'User-Agent': 'JOEL-XMD/1.0' },
    signal: AbortSignal.timeout(15000)
  });
  if (!imgRes.ok) throw new Error(`Image HTTP ${imgRes.status}`);
  return { buffer: Buffer.from(await imgRes.arrayBuffer()), artist: '' };
}

export default {
  command: 'husbu',
  aliases: ['husbando'],
  category: 'anime',
  description: 'Fetch a random SFW anime husbando artwork.',
  usage: 'husbu',

  async execute({ sock, m, from }) {
    try {
      const { buffer, artist } = await fetchHusbuImage();
      const caption = artist ? `*Anime Husbu*\nArtist: ${artist}` : '*Anime Husbu*';
      return sock.sendMessage(from, { image: buffer, caption }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Failed to fetch husbu image: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
