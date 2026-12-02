export default {
  command: 'naruto',
  aliases: ['uzumaki'],
  category: 'wallpapers',
  description: 'Fetch a random Naruto Uzumaki wallpaper.',
  usage: 'naruto',

  async execute({ sock, m, from }) {
    try {
      const res = await fetch('https://joelxmd.vercel.app/api/anime/anime-naruto');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const buffer = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(
        from,
        { image: buffer, caption: '*Naruto Uzumaki Wallpaper*' },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Naruto wallpaper failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
