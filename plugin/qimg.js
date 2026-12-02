const FEATURED_AYAHS = [
  '1:1', '2:152', '2:186', '2:255', '2:286', '3:173',
  '13:28', '55:13', '94:5', '94:6', '112:1'
];

export default {
  command: 'qimg',
  aliases: ['quranimg', 'ayahimg'],
  category: 'religion',
  description: 'Fetch a high-resolution Arabic calligraphy image and translation for a Quran Ayah.',
  usage: 'qimg [surah:ayah] (e.g. qimg 2:255)',

  async execute({ sock, m, from, text, prefix }) {
    const raw = text.trim();
    const targetRef = /^\d+:\d+$/.test(raw)
      ? raw
      : FEATURED_AYAHS[Math.floor(Math.random() * FEATURED_AYAHS.length)];

    const [surah, ayah] = targetRef.split(':');
    const imgUrl = `https://cdn.islamic.network/quran/images/high-resolution/${surah}_${ayah}.png`;

    try {
      const [imgRes, metaRes] = await Promise.all([
        fetch(imgUrl),
        fetch(`https://api.alquran.cloud/v1/ayah/${surah}:${ayah}/en.asad`).catch(() => null)
      ]);

      if (!imgRes.ok) {
        return sock.sendMessage(
          from,
          { text: `Ayah ${surah}:${ayah} not found.\nUsage: ${prefix}qimg 2:255` },
          { quoted: m }
        );
      }

      const imgBuffer = Buffer.from(await imgRes.arrayBuffer());
      let caption = `*Surah ${surah}, Ayah ${ayah}*`;

      if (metaRes?.ok) {
        const metaJson = await metaRes.json();
        const data = metaJson?.data;
        if (data?.text) {
          caption = `*${data.surah?.englishName || 'Surah'} (${surah}:${ayah})*\n\n"${data.text}"`;
        }
      }

      return sock.sendMessage(from, { image: imgBuffer, caption }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Quran image failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
