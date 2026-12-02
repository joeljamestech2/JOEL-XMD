const UCHICHA_ENDPOINTS = [
  { name: 'Itachi Uchiha', url: 'https://joelxmd.vercel.app/api/anime/anime-itachi' },
  { name: 'Madara Uchiha', url: 'https://joelxmd.vercel.app/api/anime/anime-madara' },
  { name: 'Sasuke Uchiha', url: 'https://joelxmd.vercel.app/api/anime/anime-sasuke' }
];

export default {
  command: 'uchicha',
  aliases: ['uchiha', 'itachi', 'madara'],
  category: 'wallpapers',
  description: 'Fetch a random Uchiha clan wallpaper (Itachi, Madara, or Sasuke).',
  usage: 'uchicha',

  async execute({ sock, m, from }) {
    try {
      const pick = UCHICHA_ENDPOINTS[Math.floor(Math.random() * UCHICHA_ENDPOINTS.length)];
      const res = await fetch(pick.url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const buffer = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(
        from,
        { image: buffer, caption: `*${pick.name} Wallpaper*` },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Uchicha wallpaper failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
