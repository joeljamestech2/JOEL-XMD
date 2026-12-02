export default {
  command: 'quranvid',
  aliases: ['qvideo'],
  category: 'religion',
  description: 'Fetch a Quran recitation video (optionally filter by reciter name).',
  usage: 'quranvid [reciter_name]',

  async execute({ sock, m, from, text }) {
    try {
      const res = await fetch('https://www.mp3quran.net/api/v3/videos?language=eng');
      if (!res.ok) throw new Error(`Videos API HTTP ${res.status}`);

      const json = await res.json();
      const reciters = json?.videos || [];

      const query = text.trim().toLowerCase();
      let pool = reciters;
      if (query) {
        const matched = reciters.filter((r) =>
          (r.reciter_name || '').toLowerCase().includes(query)
        );
        if (matched.length > 0) pool = matched;
      }

      const flatVideos = [];
      for (const reciter of pool) {
        for (const vid of reciter.videos || []) {
          if (vid.video_url) {
            flatVideos.push({
              reciter: reciter.reciter_name || 'Reciter',
              url: vid.video_url
            });
          }
        }
      }

      if (flatVideos.length === 0) {
        return sock.sendMessage(from, { text: 'No Quran videos available right now.' }, { quoted: m });
      }

      const picked = flatVideos[Math.floor(Math.random() * flatVideos.length)];
      return sock.sendMessage(
        from,
        {
          video: { url: picked.url },
          caption: `*Quran Recitation Video*\nReciter: ${picked.reciter}`
        },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Quran video failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
