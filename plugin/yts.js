export default {
  command: 'yts',
  aliases: ['ytsearch', 'youtubesearch'],
  category: 'search',
  description: 'Search YouTube videos and get titles, durations, views, and links.',
  usage: 'yts <query>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a search query.\nUsage: ${prefix}yts Alan Walker Faded` },
        { quoted: m }
      );
    }

    try {
      const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        },
        body: JSON.stringify({
          context: {
            client: {
              clientName: 'WEB',
              clientVersion: '2.20240726.00.00',
              hl: 'en',
              gl: 'US'
            }
          },
          query
        }),
        signal: AbortSignal.timeout(15000)
      });

      if (!res.ok) throw new Error(`YouTube HTTP ${res.status}`);
      const json = await res.json();
      const contents =
        json?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents?.[0]
          ?.itemSectionRenderer?.contents || [];

      const videos = contents
        .map((item) => item.videoRenderer)
        .filter((v) => v && v.videoId)
        .slice(0, 8);

      if (videos.length === 0) {
        return sock.sendMessage(from, { text: `No YouTube results found for "${query}".` }, { quoted: m });
      }

      const lines = [`*YouTube Search: ${query}*`, ''];
      videos.forEach((v, idx) => {
        const title = v.title?.runs?.map((r) => r.text).join('') || 'Untitled';
        const duration = v.lengthText?.simpleText || 'LIVE';
        const views = v.shortViewCountText?.simpleText || 'N/A';
        const channel = v.ownerText?.runs?.[0]?.text || 'Unknown';
        lines.push(
          `${idx + 1}. *${title}*`,
          `   Channel: ${channel} | Duration: ${duration} | Views: ${views}`,
          `   https://www.youtube.com/watch?v=${v.videoId}`
        );
      });

      const thumb = `https://i.ytimg.com/vi/${videos[0].videoId}/hqdefault.jpg`;
      return sock.sendMessage(
        from,
        { image: { url: thumb }, caption: lines.join('\n') },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `YouTube search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
