async function resolveTwitterMedia(url) {
  const statusMatch = url.match(/(?:twitter\.com|x\.com)\/([^/]+)\/status\/(\d+)/i);
  if (statusMatch) {
    const [, user, id] = statusMatch;
    const fxRes = await fetch(`https://api.fxtwitter.com/${user}/status/${id}`, {
      headers: { 'User-Agent': 'JOEL-XMD-Bot/1.0' },
      signal: AbortSignal.timeout(12000)
    });
    if (fxRes.ok) {
      const json = await fxRes.json();
      const tweet = json?.tweet;
      if (tweet) {
        const videos = tweet.media?.videos || [];
        const photos = tweet.media?.photos || [];
        if (videos.length > 0) {
          return {
            author: tweet.author?.screen_name || user,
            captionText: tweet.text || '',
            items: videos.map((v) => ({ type: 'video', url: v.url })).filter((x) => x.url)
          };
        }
        if (photos.length > 0) {
          return {
            author: tweet.author?.screen_name || user,
            captionText: tweet.text || '',
            items: photos.map((p) => ({ type: 'image', url: p.url })).filter((x) => x.url)
          };
        }
      }
    }
  }

  const apiRes = await fetch(`https://apis.davidcyriltech.my.id/twitter?url=${encodeURIComponent(url)}`, {
    signal: AbortSignal.timeout(12000)
  });
  if (apiRes.ok) {
    const json = await apiRes.json();
    const videoUrl = json?.result?.video_hd || json?.result?.video_sd || json?.video_hd || json?.url;
    if (videoUrl) {
      return {
        author: 'x',
        captionText: json?.result?.desc || '',
        items: [{ type: 'video', url: videoUrl }]
      };
    }
  }

  throw new Error('No downloadable video or image found in that X/Twitter post.');
}

export default {
  command: 'twitter',
  aliases: ['x', 'xdl', 'twdl'],
  category: 'downloads',
  description: 'Download videos, GIFs, or images from X / Twitter posts.',
  usage: 'twitter <url>',

  async execute({ sock, m, from, text, prefix }) {
    const url = text.trim();
    if (!url || !/(twitter\.com|x\.com)/i.test(url)) {
      return sock.sendMessage(
        from,
        { text: `Provide a valid X / Twitter post URL.\nUsage: ${prefix}twitter https://x.com/user/status/...` },
        { quoted: m }
      );
    }

    try {
      await sock.sendMessage(from, { text: 'Fetching X / Twitter media...' }, { quoted: m });
      const data = await resolveTwitterMedia(url);
      const caption = [`*@${data.author}*`, data.captionText].filter(Boolean).join('\n').slice(0, 900);

      const items = data.items.slice(0, 4);
      for (let i = 0; i < items.length; i += 1) {
        const item = items[i];
        if (item.type === 'video') {
          await sock.sendMessage(
            from,
            { video: { url: item.url }, caption: i === 0 ? caption : undefined },
            { quoted: m, rawFont: true }
          );
        } else {
          await sock.sendMessage(
            from,
            { image: { url: item.url }, caption: i === 0 ? caption : undefined },
            { quoted: m, rawFont: true }
          );
        }
      }
      return null;
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Twitter/X download failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
