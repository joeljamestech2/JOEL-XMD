async function findVideoMeta(query) {
  const ytIdMatch = query.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (ytIdMatch) {
    const id = ytIdMatch[1];
    const url = `https://www.youtube.com/watch?v=${id}`;
    const oembed = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`, {
      signal: AbortSignal.timeout(8000)
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    return {
      title: oembed?.title || 'YouTube Video',
      channel: oembed?.author_name || 'YouTube',
      duration: 'N/A',
      url
    };
  }

  const res = await fetch('https://www.youtube.com/youtubei/v1/search?prettyPrint=false', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'User-Agent': 'Mozilla/5.0' },
    body: JSON.stringify({
      context: { client: { clientName: 'WEB', clientVersion: '2.20240726.00.00', hl: 'en', gl: 'US' } },
      query
    }),
    signal: AbortSignal.timeout(12000)
  });
  if (!res.ok) throw new Error(`Search HTTP ${res.status}`);
  const json = await res.json();
  const contents =
    json?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents?.[0]
      ?.itemSectionRenderer?.contents || [];
  const v = contents.map((c) => c.videoRenderer).find((item) => item?.videoId);
  if (!v) return null;

  return {
    title: v.title?.runs?.map((r) => r.text).join('') || query,
    channel: v.ownerText?.runs?.[0]?.text || 'YouTube',
    duration: v.lengthText?.simpleText || 'N/A',
    url: `https://www.youtube.com/watch?v=${v.videoId}`
  };
}

function extractVideoUrl(payload) {
  if (!payload || typeof payload !== 'object') return null;
  if (typeof payload.result === 'string') return payload.result;
  return (
    payload?.result?.download_url ||
    payload?.result?.mp4 ||
    payload?.result?.url ||
    payload?.data?.dl ||
    payload?.data?.url ||
    payload?.downloadUrl ||
    payload?.url ||
    null
  );
}

async function resolveVideoUrl(ytUrl) {
  const apis = [
    `https://keithhostdeploysite-22l75uk5-ff0ccc337078.herokuapp.com/download/ytmp4?url=${encodeURIComponent(ytUrl)}`,
    `https://apis.davidcyriltech.my.id/download/ytmp4?url=${encodeURIComponent(ytUrl)}`,
    `https://joelxmd.vercel.app/api/youtube/videoplay?url=${encodeURIComponent(ytUrl)}`,
    `https://joelxmd.vercel.app/api/downloaders/ytvideo?url=${encodeURIComponent(ytUrl)}`,
    `https://api.siputzx.my.id/api/d/ytmp4?url=${encodeURIComponent(ytUrl)}`
  ];

  for (const api of apis) {
    try {
      const res = await fetch(api, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) continue;
      const json = await res.json();
      const videoUrl = extractVideoUrl(json);
      if (videoUrl && /^https?:\/\//.test(videoUrl)) {
        return videoUrl;
      }
    } catch {
      // Try next endpoint
    }
  }
  return null;
}

export default {
  command: 'video',
  aliases: ['ytmp4', 'mp4', 'ytv'],
  category: 'downloads',
  description: 'Search and download a YouTube video as MP4.',
  usage: 'video <title or youtube_url>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a video name or YouTube URL.\nUsage: ${prefix}video Alan Walker Faded` },
        { quoted: m }
      );
    }

    try {
      const meta = await findVideoMeta(query);
      if (!meta) {
        return sock.sendMessage(from, { text: `No YouTube video found for "${query}".` }, { quoted: m });
      }

      await sock.sendMessage(from, { text: `Fetching video: *${meta.title}*...` }, { quoted: m });
      const dlUrl = await resolveVideoUrl(meta.url);

      if (!dlUrl) {
        return sock.sendMessage(
          from,
          {
            text: `*${meta.title}*\nChannel: ${meta.channel}\nDuration: ${meta.duration}\n\nVideo download API is temporarily unavailable.\nYouTube URL: ${meta.url}`
          },
          { quoted: m, rawFont: true }
        );
      }

      return sock.sendMessage(
        from,
        {
          video: { url: dlUrl },
          mimetype: 'video/mp4',
          caption: `*${meta.title}*\nChannel: ${meta.channel}\nDuration: ${meta.duration}`
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Video download failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
