async function findSongMeta(query) {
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
      title: oembed?.title || 'YouTube Song',
      artist: oembed?.author_name || 'Unknown',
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
    title: v.title?.runs?.map((r) => r.text).join('') || query,
    artist: v.ownerText?.runs?.[0]?.text || 'Unknown',
    duration: v.lengthText?.simpleText || 'N/A',
    url: `https://www.youtube.com/watch?v=${v.videoId}`,
    thumb: `https://i.ytimg.com/vi/${v.videoId}/hqdefault.jpg`
  };
}

async function resolveSongDownload(ytUrl, query) {
  const apis = [
    `https://apis.davidcyriltech.my.id/download/ytmp3?url=${encodeURIComponent(ytUrl)}`,
    `https://joelxmd.vercel.app/api/youtube/audioplay?url=${encodeURIComponent(ytUrl)}`,
    `https://api.siputzx.my.id/api/d/ytmp3?url=${encodeURIComponent(ytUrl)}`
  ];

  for (const api of apis) {
    try {
      const res = await fetch(api, { signal: AbortSignal.timeout(12000) });
      if (!res.ok) continue;
      const json = await res.json();
      const url =
        json?.result?.download_url ||
        json?.result?.url ||
        json?.data?.dl ||
        json?.data?.url ||
        json?.downloadUrl ||
        json?.url;
      if (url && /^https?:\/\//.test(url)) {
        return { url, ext: 'mp3', mime: 'audio/mpeg' };
      }
    } catch {
      // Try next endpoint
    }
  }

  const audius = await fetch(
    `https://discoveryprovider.audius.co/v1/tracks/search?query=${encodeURIComponent(query)}&limit=1`,
    { signal: AbortSignal.timeout(10000) }
  ).catch(() => null);
  if (audius?.ok) {
    const j = await audius.json();
    const t = j?.data?.[0];
    if (t?.id) {
      return {
        url: `https://discoveryprovider.audius.co/v1/tracks/${t.id}/stream`,
        ext: 'mp3',
        mime: 'audio/mpeg'
      };
    }
  }

  return null;
}

export default {
  command: 'song',
  aliases: ['ytmp3', 'mp3', 'yta'],
  category: 'downloads',
  description: 'Download a song as an MP3 document file.',
  usage: 'song <song_name or youtube_url>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a song name or YouTube URL.\nUsage: ${prefix}song Blinding Lights` },
        { quoted: m }
      );
    }

    try {
      const meta = await findSongMeta(query);
      if (!meta) {
        return sock.sendMessage(from, { text: `No song found for "${query}".` }, { quoted: m });
      }

      await sock.sendMessage(from, { text: `Downloading song: *${meta.title}*...` }, { quoted: m });
      const dl = await resolveSongDownload(meta.url, meta.title);
      if (!dl) {
        return sock.sendMessage(
          from,
          { text: `Could not fetch MP3 stream right now.\nYouTube Link: ${meta.url}` },
          { quoted: m, rawFont: true }
        );
      }

      const safeFile = `${meta.title.replace(/[^a-z0-9._-]+/gi, '_').slice(0, 60)}.${dl.ext}`;
      return sock.sendMessage(
        from,
        {
          document: { url: dl.url },
          mimetype: dl.mime,
          fileName: safeFile,
          caption: `*${meta.title}*\nArtist: ${meta.artist}\nDuration: ${meta.duration}`
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Song download failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
