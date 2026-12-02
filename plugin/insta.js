async function resolveInstagram(url) {
  const endpoints = [
    `https://apis.davidcyriltech.my.id/instagram?url=${encodeURIComponent(url)}`,
    `https://api.siputzx.my.id/api/d/igdl?url=${encodeURIComponent(url)}`
  ];

  for (const endpoint of endpoints) {
    try {
      const res = await fetch(endpoint, { signal: AbortSignal.timeout(12000) });
      if (!res.ok) continue;
      const json = await res.json();

      const items = Array.isArray(json?.data)
        ? json.data
        : Array.isArray(json?.result)
          ? json.result
          : json?.result?.downloadUrl
            ? [{ url: json.result.downloadUrl, type: json.result.type }]
            : [];

      if (items.length > 0) {
        return items
          .map((item) => ({
            url: item.url || item.downloadUrl || item.link,
            type:
              item.type === 'image' || /\.(jpe?g|png|webp)(\?|$)/i.test(item.url || item.downloadUrl || '')
                ? 'image'
                : 'video'
          }))
          .filter((x) => x.url);
      }

      if (json?.downloadUrl || json?.url) {
        const mediaUrl = json.downloadUrl || json.url;
        return [{ url: mediaUrl, type: /\.(jpe?g|png|webp)(\?|$)/i.test(mediaUrl) ? 'image' : 'video' }];
      }
    } catch {
      // Try next resolver
    }
  }

  // Fallback: direct embed/page OpenGraph extraction for public reels/posts
  const embedUrl = url.replace(/\/?(\?.*)?$/, '/embed/captioned/');
  const pageRes = await fetch(embedUrl, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    signal: AbortSignal.timeout(12000)
  });
  if (pageRes.ok) {
    const html = await pageRes.text();
    const videoMatch =
      html.match(/"video_url":"([^"]+)"/) ||
      html.match(/<meta[^>]+property=["']og:video["'][^>]+content=["']([^"']+)["']/i);
    if (videoMatch?.[1]) {
      return [{ url: videoMatch[1].replace(/\\u0026/g, '&').replace(/\\\//g, '/'), type: 'video' }];
    }
    const imgMatch =
      html.match(/class="EmbeddedMediaImage"[^>]+src="([^"]+)"/i) ||
      html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i);
    if (imgMatch?.[1]) {
      return [{ url: imgMatch[1].replace(/&amp;/g, '&'), type: 'image' }];
    }
  }

  throw new Error('Could not retrieve Instagram media (post may be private or rate-limited).');
}

export default {
  command: 'insta',
  aliases: ['ig', 'igdl', 'instagram'],
  category: 'downloads',
  description: 'Download public Instagram reels, videos, and posts by URL.',
  usage: 'insta <url>',

  async execute({ sock, m, from, text, prefix }) {
    const url = text.trim();
    if (!url || !/instagram\.com/i.test(url)) {
      return sock.sendMessage(
        from,
        { text: `Provide a valid Instagram URL.\nUsage: ${prefix}insta https://www.instagram.com/reel/...` },
        { quoted: m }
      );
    }

    try {
      await sock.sendMessage(from, { text: 'Fetching Instagram media...' }, { quoted: m });
      const items = await resolveInstagram(url);
      const limited = items.slice(0, 5);

      for (let i = 0; i < limited.length; i += 1) {
        const item = limited[i];
        const caption = i === 0 ? `Instagram ${item.type}` : undefined;
        if (item.type === 'image') {
          await sock.sendMessage(from, { image: { url: item.url }, caption }, { quoted: m, rawFont: true });
        } else {
          await sock.sendMessage(from, { video: { url: item.url }, caption }, { quoted: m, rawFont: true });
        }
      }
      return null;
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Instagram download failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
