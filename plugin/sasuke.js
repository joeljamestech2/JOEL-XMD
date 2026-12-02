export default {
  command: 'sasuke',
  aliases: ['sasukewp'],
  category: 'wallpapers',
  description: 'Fetch a random Sasuke Uchiha wallpaper.',
  usage: 'sasuke',

  async execute({ sock, m, from }) {
    try {
      const res = await fetch('https://joelxmd.vercel.app/api/anime/anime-sasuke');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const buffer = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(
        from,
        { image: buffer, caption: '*Sasuke Uchiha Wallpaper*' },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Sasuke wallpaper failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
