export default {
  command: 'porn',
  aliases: ['xnxx', 'pornbrowser', 'adultsearch'],
  category: 'owner',
  description: 'Search XNXX adult videos and send 3 random video results as MP4 with cover thumbnails.',
  usage: 'porn <search query> (e.g. porn cum)',

  async execute({ sock, m, from, text, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const query = text.trim() || 'cum';

    try {
      await sock.sendMessage(from, { text: `Searching 3 adult videos for "${query}"...` }, { quoted: m });

      const apiUrl = `https://api.omegatech.app/api/Porn/Xnxx?action=search&query=${encodeURIComponent(query)}`;
      const res = await fetch(apiUrl);
      if (!res.ok) throw new Error(`API HTTP ${res.status}`);
      const json = await res.json();
      const results = json?.results || [];

      if (results.length === 0) {
        return sock.sendMessage(from, { text: `No videos found for "${query}".` }, { quoted: m });
      }

      // Pick exactly 3 random unique results
      const shuffled = results.sort(() => 0.5 - Math.random());
      const selected = shuffled.slice(0, Math.min(3, shuffled.length));

      for (const item of selected) {
        const title = item.title || 'Untitled';
        const channel = item.channel?.name || 'Unknown';
        const duration = item.duration || 'N/A';
        const views = item.views || 'N/A';
        const rating = item.rating || 'N/A';
        const resolution = item.resolution || 'N/A';
        const cover = item.thumbnail?.cover;
        const previewVideo = item.thumbnail?.preview || item.url;

        const caption = [
          `🔞 *${title}*`,
          `📺 Channel: ${channel}`,
          `⏱️ Duration: ${duration} | 👁️ Views: ${views}`,
          `⭐ Rating: ${rating} | 🎞️ Resolution: ${resolution}`,
          ``,
          `🔗 ${item.url}`
        ].join('\n');

        // Send cover thumbnail info card first if available
        if (cover) {
          await sock.sendMessage(
            from,
            {
              image: { url: cover },
              caption
            },
            { quoted: m, rawFont: true }
          );
        }

        // Send video file as MP4
        try {
          await sock.sendMessage(
            from,
            {
              video: { url: previewVideo },
              caption: `🎥 *${title}*`
            },
            { quoted: m }
          );
        } catch {
          // Fallback if direct video stream fails
        }
      }

      return undefined;
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Porn command failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
