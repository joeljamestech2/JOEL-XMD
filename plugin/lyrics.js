export default {
  command: 'lyrics',
  aliases: ['lyric', 'lirik'],
  category: 'downloads',
  description: 'Fetch full song lyrics by title or artist.',
  usage: 'lyrics <song_name>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a song title or artist.\nUsage: ${prefix}lyrics Alan Walker Faded` },
        { quoted: m }
      );
    }

    try {
      const res = await fetch(`https://lrclib.net/api/search?q=${encodeURIComponent(query)}`, {
        headers: { 'User-Agent': 'JOEL-XMD-Bot/1.0' },
        signal: AbortSignal.timeout(12000)
      });
      if (!res.ok) throw new Error(`Lyrics HTTP ${res.status}`);

      const list = await res.json();
      const match = (Array.isArray(list) ? list : []).find((item) => item?.plainLyrics?.trim());
      if (!match) {
        return sock.sendMessage(from, { text: `No lyrics found for "${query}".` }, { quoted: m });
      }

      const header = [
        `*${match.trackName || query}*`,
        `Artist: ${match.artistName || 'Unknown'}`,
        match.albumName ? `Album: ${match.albumName}` : ''
      ]
        .filter(Boolean)
        .join('\n');

      const body = match.plainLyrics.trim().slice(0, 3500);
      return sock.sendMessage(
        from,
        { text: `${header}\n\n${body}` },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Lyrics lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
