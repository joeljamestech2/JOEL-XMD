export default {
  command: 'cosplay',
  aliases: ['animecosplay'],
  category: 'waifu',
  description: 'Fetch a random anime cosplay photo.',
  usage: 'cosplay',

  async execute({ sock, m, from }) {
    try {
      let res = await fetch('https://joelxmd.vercel.app/api/anime/anime-cosplay');
      if (!res.ok || !(res.headers.get('content-type') || '').startsWith('image/')) {
        res = await fetch('https://joelxmd.vercel.app/api/images/random-pics?category=cosplay');
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const buffer = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(from, { image: buffer, caption: '*Anime Cosplay*' }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Cosplay fetch failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
