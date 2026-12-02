export default {
  command: 'random',
  aliases: ['randomwp', 'wallpaper'],
  category: 'wallpapers',
  description: 'Fetch a random mobile wallpaper.',
  usage: 'random',

  async execute({ sock, m, from }) {
    try {
      let res = await fetch('https://joelxmd.vercel.app/api/images/random-pics?category=wallhp');
      if (!res.ok || !(res.headers.get('content-type') || '').startsWith('image/')) {
        res = await fetch('https://joelxmd.vercel.app/api/images/random');
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const buffer = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(
        from,
        { image: buffer, caption: '*Random Wallpaper*' },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Wallpaper fetch failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
