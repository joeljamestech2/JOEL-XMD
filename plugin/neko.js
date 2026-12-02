export default {
  command: 'neko',
  aliases: ['catgirl'],
  category: 'waifu',
  description: 'Fetch an SFW anime neko image.',
  usage: 'neko',

  async execute({ sock, m, from }) {
    try {
      const res = await fetch('https://joelxmd.vercel.app/api/images/animeimages?category=neko');
      if (res.ok && (res.headers.get('content-type') || '').startsWith('image/')) {
        const buffer = Buffer.from(await res.arrayBuffer());
        return sock.sendMessage(from, { image: buffer, caption: '*Neko*' }, { quoted: m });
      }

      const fbRes = await fetch('https://nekos.best/api/v2/neko', {
        headers: { 'User-Agent': 'JOEL-XMD/1.0' }
      });
      if (!fbRes.ok) throw new Error(`HTTP ${fbRes.status}`);
      const fbJson = await fbRes.json();
      const url = fbJson?.results?.[0]?.url;
      if (!url) throw new Error('No image URL found.');

      const imgRes = await fetch(url);
      const buffer = Buffer.from(await imgRes.arrayBuffer());
      return sock.sendMessage(from, { image: buffer, caption: '*Neko*' }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Neko fetch failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
