export default {
  command: 'ringtone',
  aliases: ['ringtones', 'sfx'],
  category: 'search',
  description: 'Search ringtones and sound clips and receive a playable audio sample.',
  usage: 'ringtone <query>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a ringtone or sound name.\nUsage: ${prefix}ringtone marimba` },
        { quoted: m }
      );
    }

    try {
      const res = await fetch(
        `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=5`,
        { signal: AbortSignal.timeout(12000) }
      );
      if (!res.ok) throw new Error(`Ringtone search HTTP ${res.status}`);

      const json = await res.json();
      const tracks = (json?.results || []).filter((t) => t.previewUrl);
      if (tracks.length === 0) {
        return sock.sendMessage(from, { text: `No ringtones or sound clips found for "${query}".` }, { quoted: m });
      }

      const top = tracks[0];
      const list = tracks
        .map((t, idx) => `${idx + 1}. ${t.trackName} — ${t.artistName}`)
        .join('\n');

      await sock.sendMessage(
        from,
        { text: `*Ringtone Search: ${query}*\n\n${list}\n\nSending top match audio...` },
        { quoted: m, rawFont: true }
      );

      return sock.sendMessage(
        from,
        {
          audio: { url: top.previewUrl },
          mimetype: 'audio/mp4',
          ptt: false
        },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Ringtone search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
