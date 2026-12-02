async function resolveSurah(query) {
  const res = await fetch('https://api.alquran.cloud/v1/surah');
  if (!res.ok) throw new Error(`Surah list HTTP ${res.status}`);
  const json = await res.json();
  const list = json?.data || [];

  const num = Number(query);
  if (Number.isInteger(num) && num >= 1 && num <= 114) {
    return list.find((s) => s.number === num) || null;
  }

  const q = query.toLowerCase().replace(/[^a-z0-9]/g, '');
  return (
    list.find((s) => s.englishName.toLowerCase().replace(/[^a-z0-9]/g, '').includes(q)) ||
    null
  );
}

export default {
  command: 'surahaudio',
  aliases: ['quranaudio', 'tilawat'],
  category: 'religion',
  description: 'Stream or download full Surah audio recitation (Mishary Alafasy).',
  usage: 'surahaudio <surah_number_or_name> (e.g. surahaudio 1 or surahaudio yasin)',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a Surah number (1-114) or name.\nUsage: ${prefix}surahaudio 1\nExample: ${prefix}surahaudio Al-Fatihah` },
        { quoted: m }
      );
    }

    try {
      const surah = await resolveSurah(query);
      if (!surah) {
        return sock.sendMessage(
          from,
          { text: `Surah "${query}" not found. Use ${prefix}surahmenu to browse Surahs.` },
          { quoted: m }
        );
      }

      const audioUrl = `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${surah.number}.mp3`;
      const headRes = await fetch(audioUrl, { method: 'HEAD' });
      const sizeBytes = Number(headRes.headers.get('content-length') || 0);

      if (sizeBytes > 45 * 1024 * 1024) {
        return sock.sendMessage(
          from,
          {
            text: `*${surah.number}. ${surah.englishName} (${surah.name})*\nReciter: Mishary Rashid Alafasy\nSize: ${(sizeBytes / (1024 * 1024)).toFixed(1)} MB\n\nDirect MP3: ${audioUrl}`
          },
          { quoted: m, rawFont: true }
        );
      }

      await sock.sendMessage(
        from,
        { text: `Fetching Surah *${surah.englishName}* (${surah.number}/114)...` },
        { quoted: m }
      );

      const audioRes = await fetch(audioUrl);
      if (!audioRes.ok) throw new Error(`Audio HTTP ${audioRes.status}`);
      const buffer = Buffer.from(await audioRes.arrayBuffer());

      return sock.sendMessage(
        from,
        {
          audio: buffer,
          mimetype: 'audio/mpeg',
          fileName: `${surah.number}_${surah.englishName}.mp3`
        },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Surah audio failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
