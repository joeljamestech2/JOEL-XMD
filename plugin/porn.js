export default {
  command: 'porn',
  aliases: ['xnxx', 'pornbrowser', 'adultsearch'],
  category: 'owner',
  description: 'Search XNXX adult videos and send 3 random results with cover thumbnails and direct links.',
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
        const resoultion = item.resolution || 'N/A';
        const cover = item.thumbnail?.cover;
        const videoUrl = item.url;

        const caption = [
          `🔞 *${title}*`,
          `📺 Channel: ${channel}`,
          `⏱️ Duration: ${duration} | 👁️ Views: ${views}`,
          `⭐ Rating: ${rating} | 🎞️ Resolution: ${resoultion}`,
          ``,
          `🔗 ${videoUrl}`
        ].join('\n');

        if (cover) {
          await sock.sendMessage(
            from,
            {
              image: { url: cover },
              caption
            },
            { quoted: m, rawFont: true }
          );
        } else {
          await sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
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
