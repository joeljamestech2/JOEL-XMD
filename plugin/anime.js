export default {
  command: 'anime',
  aliases: ['animewp', 'animewall'],
  category: 'wallpapers',
  description: 'Fetch a random high-quality anime wallpaper.',
  usage: 'anime',

  async execute({ sock, m, from }) {
    try {
      const res = await fetch('https://joelxmd.vercel.app/api/anime/wprandom');
      if (res.ok && (res.headers.get('content-type') || '').startsWith('image/')) {
        const buffer = Buffer.from(await res.arrayBuffer());
        return sock.sendMessage(from, { image: buffer, caption: '*Anime Wallpaper*' }, { quoted: m });
      }

      const fbRes = await fetch('https://nekos.best/api/v2/waifu', {
        headers: { 'User-Agent': 'JOEL-XMD/1.0' }
      });
      if (!fbRes.ok) throw new Error(`HTTP ${fbRes.status}`);
      const fbJson = await fbRes.json();
      const url = fbJson?.results?.[0]?.url;
      if (!url) throw new Error('No wallpaper URL found.');

      const imgRes = await fetch(url);
      const buffer = Buffer.from(await imgRes.arrayBuffer());
      return sock.sendMessage(from, { image: buffer, caption: '*Anime Wallpaper*' }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Wallpaper fetch failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
