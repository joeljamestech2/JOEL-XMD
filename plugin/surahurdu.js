async function resolveSurahNumber(query) {
  const num = Number(query);
  if (Number.isInteger(num) && num >= 1 && num <= 114) return num;

  const res = await fetch('https://api.alquran.cloud/v1/surah');
  if (!res.ok) return null;
  const json = await res.json();
  const q = query.toLowerCase().replace(/[^a-z0-9]/g, '');
  const found = (json?.data || []).find((s) =>
    s.englishName.toLowerCase().replace(/[^a-z0-9]/g, '').includes(q)
  );
  return found?.number || null;
}

export default {
  command: 'surahurdu',
  aliases: ['quranurdu', 'urduquran'],
  category: 'religion',
  description: 'Read a Quran Surah or Ayah with Arabic text and Urdu translation.',
  usage: 'surahurdu <surah_or_name | surah:ayah> (e.g. surahurdu 112 or surahurdu 2:255)',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim() || '1';

    try {
      if (/^\d+:\d+$/.test(query)) {
        const res = await fetch(
          `https://api.alquran.cloud/v1/ayah/${query}/editions/quran-uthmani,ur.jalandhry`
        );
        if (!res.ok) throw new Error(`Ayah HTTP ${res.status}`);
        const json = await res.json();
        const [ar, ur] = json?.data || [];
        if (!ar || !ur) throw new Error('Ayah not found');

        const out = [
          `*${ar.surah?.englishName || 'Surah'} (${query})*`,
          '',
          ar.text,
          '',
          `*اردو ترجمہ:*`,
          ur.text
        ].join('\n');

        return sock.sendMessage(from, { text: out }, { quoted: m, rawFont: true });
      }

      const surahNum = await resolveSurahNumber(query);
      if (!surahNum) {
        return sock.sendMessage(
          from,
          { text: `Surah "${query}" not found.\nUsage: ${prefix}surahurdu 112 or ${prefix}surahurdu 2:255` },
          { quoted: m }
        );
      }

      const res = await fetch(
        `https://api.alquran.cloud/v1/surah/${surahNum}/editions/quran-uthmani,ur.jalandhry`
      );
      if (!res.ok) throw new Error(`Surah HTTP ${res.status}`);

      const json = await res.json();
      const [arSurah, urSurah] = json?.data || [];
      if (!arSurah || !urSurah) throw new Error('Surah data missing');

      const ayahs = arSurah.ayahs || [];
      const limit = Math.min(ayahs.length, 15);
      const blocks = [
        `*${arSurah.englishName} (${arSurah.name}) — Urdu Translation*`,
        `Ayahs: ${ayahs.length} (showing 1-${limit})`,
        ''
      ];

      for (let i = 0; i < limit; i += 1) {
        blocks.push(
          `[${ayahs[i].numberInSurah}] ${ayahs[i].text}`,
          `${urSurah.ayahs[i]?.text || ''}`,
          ''
        );
      }

      if (ayahs.length > limit) {
        blocks.push(`For a specific Ayah: ${prefix}surahurdu ${surahNum}:16`);
      }

      return sock.sendMessage(
        from,
        { text: blocks.join('\n').slice(0, 3900) },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Surah Urdu failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
