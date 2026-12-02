async function resolveTikTok(url) {
  const tikwmRes = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`, {
    signal: AbortSignal.timeout(15000)
  });
  if (tikwmRes.ok) {
    const json = await tikwmRes.json();
    const data = json?.data;
    if (json?.code === 0 && data) {
      return {
        title: data.title || 'TikTok Media',
        author: data.author?.unique_id || data.author?.nickname || 'unknown',
        videoUrl: data.hdplay || data.play || data.wmplay,
        images: Array.isArray(data.images) ? data.images : [],
        musicUrl: data.music
      };
    }
  }

  const fallbackRes = await fetch(`https://apis.davidcyriltech.my.id/download/tiktok?url=${encodeURIComponent(url)}`, {
    signal: AbortSignal.timeout(12000)
  });
  if (fallbackRes.ok) {
    const json = await fallbackRes.json();
    const videoUrl = json?.result?.video || json?.video || json?.url;
    if (videoUrl) {
      return {
        title: json?.result?.title || 'TikTok Video',
        author: json?.result?.author || 'unknown',
        videoUrl,
        images: [],
        musicUrl: json?.result?.music
      };
    }
  }

  throw new Error('Could not resolve TikTok video.');
}

export default {
  command: 'tiktok',
  aliases: ['tt', 'ttdl'],
  category: 'downloads',
  description: 'Download watermark-free TikTok videos or photo slideshows by URL.',
  usage: 'tiktok <url>',

  async execute({ sock, m, from, text, prefix }) {
    const url = text.trim();
    if (!url || !/(tiktok\.com|vt\.tiktok\.com|vm\.tiktok\.com)/i.test(url)) {
      return sock.sendMessage(
        from,
        { text: `Provide a valid TikTok URL.\nUsage: ${prefix}tiktok https://www.tiktok.com/@user/video/...` },
        { quoted: m }
      );
    }

    try {
      await sock.sendMessage(from, { text: 'Fetching TikTok media...' }, { quoted: m });
      const data = await resolveTikTok(url);
      const caption = [`*${data.title}*`, `Author: @${data.author}`].join('\n');

      if (data.images.length > 0) {
        const slides = data.images.slice(0, 6);
        for (let i = 0; i < slides.length; i += 1) {
          await sock.sendMessage(
            from,
            { image: { url: slides[i] }, caption: i === 0 ? caption : undefined },
            { quoted: m, rawFont: true }
          );
        }
        return null;
      }

      if (!data.videoUrl) throw new Error('No video stream returned.');

      return sock.sendMessage(
        from,
        { video: { url: data.videoUrl }, caption },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `TikTok download failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
