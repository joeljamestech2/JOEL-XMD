async function resolvePinterest(url) {
  const pageRes = await fetch(url, {
    redirect: 'follow',
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    signal: AbortSignal.timeout(15000)
  });

  if (pageRes.ok) {
    const html = await pageRes.text();
    const videoMatch = html.match(/https:\/\/v\d*\.pinimg\.com\/videos\/[^"'\\\s<>]+\.mp4/i);
    if (videoMatch?.[0]) {
      return { mediaUrl: videoMatch[0], type: 'video' };
    }

    const origMatch = html.match(/https:\/\/i\.pinimg\.com\/originals\/[^"'\\\s<>]+\.(?:jpe?g|png|webp|gif)/i);
    if (origMatch?.[0]) {
      return { mediaUrl: origMatch[0], type: 'image' };
    }

    const hdMatch = html.match(/https:\/\/i\.pinimg\.com\/736x\/[^"'\\\s<>]+\.(?:jpe?g|png|webp|gif)/i);
    if (hdMatch?.[0]) {
      return { mediaUrl: hdMatch[0], type: 'image' };
    }
  }

  const apiRes = await fetch(`https://apis.davidcyriltech.my.id/pinterest?url=${encodeURIComponent(url)}`, {
    signal: AbortSignal.timeout(12000)
  });
  if (apiRes.ok) {
    const json = await apiRes.json();
    const mediaUrl = json?.result?.url || json?.result?.video || json?.result?.image || json?.url;
    if (mediaUrl) {
      return { mediaUrl, type: /\.mp4(\?|$)/i.test(mediaUrl) ? 'video' : 'image' };
    }
  }

  throw new Error('Could not extract image or video from that Pinterest link.');
}

export default {
  command: 'pinterestdl',
  aliases: ['pindl'],
  category: 'downloads',
  description: 'Download an image or video pin from Pinterest by URL.',
  usage: 'pinterestdl <url>',

  async execute({ sock, m, from, text, prefix }) {
    const url = text.trim();
    if (!url || !/(pinterest\.|pin\.it)/i.test(url)) {
      return sock.sendMessage(
        from,
        { text: `Provide a valid Pinterest URL.\nUsage: ${prefix}pinterestdl https://www.pinterest.com/pin/...` },
        { quoted: m }
      );
    }

    try {
      await sock.sendMessage(from, { text: 'Fetching Pinterest media...' }, { quoted: m });
      const { mediaUrl, type } = await resolvePinterest(url);

      if (type === 'video') {
        return sock.sendMessage(
          from,
          { video: { url: mediaUrl }, caption: 'Pinterest Video' },
          { quoted: m, rawFont: true }
        );
      }

      return sock.sendMessage(
        from,
        { image: { url: mediaUrl }, caption: 'Pinterest Image' },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Pinterest download failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
