export default {
  command: 'surahmenu',
  aliases: ['surahs', 'quranlist'],
  category: 'religion',
  description: 'Browse or search all 114 Surahs of the Holy Quran.',
  usage: 'surahmenu [page 1-3 | search]',

  async execute({ sock, m, from, text, prefix }) {
    try {
      const res = await fetch('https://api.alquran.cloud/v1/surah');
      if (!res.ok) throw new Error(`Quran API HTTP ${res.status}`);

      const json = await res.json();
      const surahs = json?.data || [];
      if (surahs.length === 0) throw new Error('No Surahs returned.');

      const arg = text.trim();
      const pageNum = Number(arg);

      if (arg && Number.isNaN(pageNum)) {
        const q = arg.toLowerCase();
        const matches = surahs.filter(
          (s) =>
            s.englishName.toLowerCase().includes(q) ||
            s.englishNameTranslation.toLowerCase().includes(q) ||
            s.name.includes(arg)
        );
        if (matches.length === 0) {
          return sock.sendMessage(from, { text: `No Surah matching "${arg}".` }, { quoted: m });
        }

        const list = matches.slice(0, 20).map(
          (s) => `${s.number}. ${s.englishName} (${s.name}) — ${s.numberOfAyahs} Ayahs [${s.revelationType}]`
        );
        return sock.sendMessage(
          from,
          { text: `*Surah Search: ${arg}*\n\n${list.join('\n')}` },
          { quoted: m }
        );
      }

      const page = Number.isInteger(pageNum) && pageNum >= 1 && pageNum <= 3 ? pageNum : 1;
      const perPage = 38;
      const start = (page - 1) * perPage;
      const slice = surahs.slice(start, start + perPage);

      const lines = [
        `*Holy Quran — Surah Menu (Page ${page}/3)*`,
        '',
        ...slice.map((s) => `${s.number}. ${s.englishName} (${s.name}) · ${s.numberOfAyahs}v`),
        '',
        `Audio: ${prefix}surahaudio <number>`,
        `Urdu: ${prefix}surahurdu <number>`,
        `Next page: ${prefix}surahmenu ${page < 3 ? page + 1 : 1}`
      ];

      return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Surah menu failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
