export default {
  command: 'abstract',
  aliases: ['aestheticwp', 'abstractwp'],
  category: 'wallpapers',
  description: 'Fetch an aesthetic / abstract mobile wallpaper.',
  usage: 'abstract',

  async execute({ sock, m, from }) {
    try {
      const res = await fetch('https://joelxmd.vercel.app/api/images/random-pics?category=aesthetic');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const buffer = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(
        from,
        { image: buffer, caption: '*Abstract / Aesthetic Wallpaper*' },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Abstract wallpaper failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
