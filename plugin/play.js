const FORWARDED_NEWSLETTER_JID = '120363414778680194@newsletter';

async function searchYoutubeOne(query) {
  const ytIdMatch = query.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (ytIdMatch) {
    const videoId = ytIdMatch[1];
    const url = `https://www.youtube.com/watch?v=${videoId}`;
    const oembed = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(url)}&format=json`, {
      signal: AbortSignal.timeout(8000)
    })
      .then((r) => (r.ok ? r.json() : null))
      .catch(() => null);
    return {
      videoId,
      url,
      title: oembed?.title || 'YouTube Audio',
      channel: oembed?.author_name || 'YouTube',
      duration: 'N/A',
      thumb: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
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
  if (!res.ok) throw new Error(`YouTube search HTTP ${res.status}`);
  const json = await res.json();
  const contents =
    json?.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents?.[0]
      ?.itemSectionRenderer?.contents || [];
  const v = contents.map((c) => c.videoRenderer).find((item) => item?.videoId);
  if (!v) return null;

  return {
    videoId: v.videoId,
    url: `https://www.youtube.com/watch?v=${v.videoId}`,
    title: v.title?.runs?.map((r) => r.text).join('') || query,
    channel: v.ownerText?.runs?.[0]?.text || 'YouTube',
    duration: v.lengthText?.simpleText || 'N/A',
    thumb: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
  };
}

function extractAudioUrl(payload) {
  if (!payload || typeof payload !== 'object') return null;
  if (typeof payload.result === 'string') return payload.result;
  return (
    payload?.result?.download_url ||
    payload?.result?.url ||
    payload?.data?.dl ||
    payload?.data?.url ||
    payload?.downloadUrl ||
    payload?.url ||
    null
  );
}

async function resolveAudioUrl(ytUrl, query) {
  const apiCandidates = [
    `https://keithhostdeploysite-22l75uk5-ff0ccc337078.herokuapp.com/download/audio?url=${encodeURIComponent(ytUrl)}`,
    `https://apis.davidcyriltech.my.id/download/ytmp3?url=${encodeURIComponent(ytUrl)}`,
    `https://joelxmd.vercel.app/api/youtube/audioplay?url=${encodeURIComponent(ytUrl)}`,
    `https://api.siputzx.my.id/api/d/ytmp3?url=${encodeURIComponent(ytUrl)}`
  ];

  for (const endpoint of apiCandidates) {
    try {
      const res = await fetch(endpoint, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) continue;
      const json = await res.json();
      const audioUrl = extractAudioUrl(json);
      if (audioUrl && /^https?:\/\//.test(audioUrl)) {
        return { audioUrl, source: 'YouTube Audio', mimetype: 'audio/mpeg' };
      }
    } catch {
      // Try next audio source
    }
  }

  // Fallback to Audius full-track stream search
  const audiusRes = await fetch(
    `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&limit=1`,
    { signal: AbortSignal.timeout(10000) }
  ).catch(() => null);
  if (audiusRes?.ok) {
    const json = await audiusRes.json();
    const track = json?.data?.[0];
    if (track?.id) {
      return {
        audioUrl: `https://discoveryprovider.audius.co/v1/tracks/${track.id}/stream`,
        source: `Audius (${track.title || query})`,
        mimetype: 'audio/mpeg'
      };
    }
  }

  // Fallback to iTunes preview if full stream unavailable
  const itunesRes = await fetch(
    `https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=1`,
    { signal: AbortSignal.timeout(8000) }
  ).catch(() => null);
  if (itunesRes?.ok) {
    const json = await itunesRes.json();
    const item = json?.results?.[0];
    if (item?.previewUrl) {
      return {
        audioUrl: item.previewUrl,
        source: 'iTunes Preview (30s)',
        mimetype: 'audio/mp4'
      };
    }
  }

  return null;
}

export default {
  command: 'play',
  aliases: ['ytplay', 'music'],
  category: 'downloads',
  description: 'Search and play a track or YouTube audio in WhatsApp.',
  usage: 'play <song_name or youtube_url>',

  async execute({ sock, m, from, text, prefix, config }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a song name or YouTube URL.\nUsage: ${prefix}play Alan Walker Faded` },
        { quoted: m }
      );
    }

    try {
      const video = await searchYoutubeOne(query);
      if (!video) {
        return sock.sendMessage(from, { text: `No matching track found for "${query}".` }, { quoted: m });
      }

      const botName = config?.BOT_NAME || 'JOEL-XMD';
      const developer = config?.DEVELOPER || 'joeljamestech';

      const caption = [
        `╭─❍「 ${botName} NOW PLAYING 」❍`,
        `│ *🎵 title: ${video.title}`,
        `│ *📺 channel: ${video.channel}`,
        `│ *⏱️ duration: ${video.duration}`,
        `│ *🔗 link: ${video.url}`,
        `╰─────❍`
      ].join('\n');

      await sock.sendMessage(
        from,
        {
          image: { url: video.thumb },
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
              title: video.title,
              body: `${botName} | Developer: ${developer}`,
              thumbnailUrl: video.thumb,
              sourceUrl: video.url,
              mediaType: 1,
              renderLargerThumbnail: true
            }
          }
        },
        { quoted: m, rawFont: true }
      );

      const resolved = await resolveAudioUrl(video.url, video.title || query);
      if (!resolved) {
        return sock.sendMessage(
          from,
          { text: `Audio stream servers are currently busy. Watch directly: ${video.url}` },
          { quoted: m, rawFont: true }
        );
      }

      return sock.sendMessage(
        from,
        {
          audio: { url: resolved.audioUrl },
          mimetype: resolved.mimetype || 'audio/mpeg',
          ptt: false
        },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Play failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
