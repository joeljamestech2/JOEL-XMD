const YT_MP4_ENDPOINTS = [
  'https://keithhostdeploysite-22l75uk5-ff0ccc337078.herokuapp.com/download/ytmp4',
  'https://keithhostdeploysite-22l75uk5-ff0ccc337078.herokuapp.com/download/video',
  'https://joelxmd.vercel.app/api/youtube/videoplay',
  'https://apis.davidcyriltech.my.id/download/ytmp4',
  'https://api.siputzx.my.id/api/d/ytmp4'
];

const FORWARDED_NEWSLETTER_JID = '120363414778680194@newsletter';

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
      videoId: id,
      title: oembed?.title || 'YouTube Video',
      channel: oembed?.author_name || 'YouTube',
      duration: 'N/A',
      url,
      thumb: `https://i.ytimg.com/vi/${id}/hqdefault.jpg`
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
    videoId: v.videoId,
    title: v.title?.runs?.map((r) => r.text).join('') || query,
    channel: v.ownerText?.runs?.[0]?.text || 'YouTube',
    duration: v.lengthText?.simpleText || 'N/A',
    url: `https://www.youtube.com/watch?v=${v.videoId}`,
    thumb: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
  };
}

function isMediaUrl(val) {
  if (typeof val !== 'string') return false;
  const trimmed = val.trim();
  if (!/^https?:\/\//i.test(trimmed)) return false;
  // Ignore YouTube page links or thumbnail images so we only grab actual video stream/play URLs
  if (/^https?:\/\/(www\.|m\.)?(youtube\.com|youtu\.be|i\.ytimg\.com)\//i.test(trimmed)) {
    return false;
  }
  return true;
}

function extractVideoUrl(payload, depth = 0) {
  if (!payload || depth > 5) return null;

  if (typeof payload === 'string') {
    return isMediaUrl(payload) ? payload.trim() : null;
  }

  if (Array.isArray(payload)) {
    for (const item of payload) {
      const found = extractVideoUrl(item, depth + 1);
      if (found) return found;
    }
    return null;
  }

  if (typeof payload === 'object') {
    const priorityKeys = [
      'play_url',
      'playUrl',
      'video_url',
      'videoUrl',
      'stream_url',
      'streamUrl',
      'media_url',
      'mediaUrl',
      'download_url',
      'downloadUrl',
      'mp4',
      'dl',
      'url',
      'link',
      'result',
      'data'
    ];

    for (const key of priorityKeys) {
      if (Object.prototype.hasOwnProperty.call(payload, key)) {
        const found = extractVideoUrl(payload[key], depth + 1);
        if (found) return found;
      }
    }

    for (const val of Object.values(payload)) {
      const found = extractVideoUrl(val, depth + 1);
      if (found) return found;
    }
  }

  return null;
}

async function resolveVideoUrl(ytUrl) {
  for (const base of YT_MP4_ENDPOINTS) {
    try {
      const endpoint = `${base}?url=${encodeURIComponent(ytUrl)}`;
      const res = await fetch(endpoint, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) continue;

      const contentType = res.headers.get('content-type') || '';
      if (contentType.includes('video/')) {
        return endpoint;
      }

      const json = await res.json();
      const videoUrl = extractVideoUrl(json);
      if (videoUrl) {
        return videoUrl;
      }
    } catch {
      // Try next API endpoint
    }
  }

  throw new Error('All video stream servers returned no valid video play URL');
}

export default {
  command: 'video',
  aliases: ['ytmp4', 'mp4', 'ytv'],
  category: 'downloads',
  description: 'Search and download a YouTube video as MP4.',
  usage: 'video <title or youtube_url>',

  async execute({ sock, m, from, text, prefix, config }) {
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

      const botName = config?.BOT_NAME || 'JOEL-XMD';
      const developer = config?.DEVELOPER || 'joeljamestech';

      const caption = [
        `╭─❍「 ${botName} VIDEO 」❍`,
        `│ *🎬 title: ${meta.title}`,
        `│ *📺 channel: ${meta.channel}`,
        `│ *⏱️ duration: ${meta.duration}`,
        `│ *🔗 link: ${meta.url}`,
        `╰─────❍`
      ].join('\n');

      await sock.sendMessage(from, { text: `Fetching video: *${meta.title}*...` }, { quoted: m });
      const playUrl = await resolveVideoUrl(meta.url);

      return sock.sendMessage(
        from,
        {
          video: { url: playUrl },
          mimetype: 'video/mp4',
          caption,
          contextInfo: {
            forwardingScore: 999,
            isForwarded: true,
            forwardedNewsletterMessageInfo: {
              newsletterJid: FORWARDED_NEWSLETTER_JID,
              newsletterName: botName,
              serverMessageId: 1
            },
            externalAdReply: {
              title: meta.title,
              body: `${botName} | Developer: ${developer}`,
              thumbnailUrl: meta.thumb,
              sourceUrl: meta.url,
              mediaType: 1,
              renderLargerThumbnail: true
            }
          }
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
