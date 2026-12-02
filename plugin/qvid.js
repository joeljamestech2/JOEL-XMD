export default {
  command: 'qvid',
  aliases: [],
  category: 'religion',
  description: 'Get a short Quran video clip or list available reciters.',
  usage: 'qvid [list | reciter_name]',

  async execute({ sock, m, from, text, prefix }) {
    try {
      const res = await fetch('https://www.mp3quran.net/api/v3/videos?language=eng');
      if (!res.ok) throw new Error(`Videos API HTTP ${res.status}`);

      const json = await res.json();
      const reciters = json?.videos || [];
      const arg = text.trim();

      if (arg.toLowerCase() === 'list') {
        const names = reciters
          .map((r, i) => `${i + 1}. ${r.reciter_name} (${r.videos?.length || 0} clips)`)
          .slice(0, 30);
        return sock.sendMessage(
          from,
          { text: `*Quran Video Reciters*\n\n${names.join('\n')}\n\nPlay: ${prefix}qvid <name>` },
          { quoted: m }
        );
      }

      let pool = reciters;
      if (arg) {
        const q = arg.toLowerCase();
        const filtered = reciters.filter((r) => (r.reciter_name || '').toLowerCase().includes(q));
        if (filtered.length === 0) {
          return sock.sendMessage(
            from,
            { text: `No reciter found for "${arg}". Try ${prefix}qvid list` },
            { quoted: m }
          );
        }
        pool = filtered;
      }

      const candidates = [];
      for (const r of pool) {
        for (const v of r.videos || []) {
          if (v.video_url) {
            candidates.push({ reciter: r.reciter_name || 'Reciter', url: v.video_url });
          }
        }
      }

      if (candidates.length === 0) {
        return sock.sendMessage(from, { text: 'No clips found.' }, { quoted: m });
      }

      // Prefer clips under 25 MB for fast WhatsApp delivery when checking HEAD
      let chosen = candidates[Math.floor(Math.random() * candidates.length)];
      for (let i = 0; i < Math.min(4, candidates.length); i += 1) {
        const test = candidates[Math.floor(Math.random() * candidates.length)];
        try {
          const head = await fetch(test.url, { method: 'HEAD' });
          const len = Number(head.headers.get('content-length') || 0);
          if (len > 0 && len <= 25 * 1024 * 1024) {
            chosen = test;
            break;
          }
        } catch {
          // Keep fallback chosen
        }
      }

      return sock.sendMessage(
        from,
        {
          video: { url: chosen.url },
          caption: `*Quran Clip*\nReciter: ${chosen.reciter}`
        },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Qvid error: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
