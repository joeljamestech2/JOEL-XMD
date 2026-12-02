function unescapeFbUrl(raw) {
  return raw
    .replace(/\\u0025/g, '%')
    .replace(/\\\//g, '/')
    .replace(/&amp;/g, '&');
}

async function resolveFacebookVideo(url) {
  try {
    const apiRes = await fetch(`https://apis.davidcyriltech.my.id/facebook?url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(12000)
    });
    if (apiRes.ok) {
      const json = await apiRes.json();
      const downloads = json?.result?.downloads || json?.downloads || [];
      if (Array.isArray(downloads) && downloads.length > 0) {
        const hd = downloads.find((d) => /hd/i.test(d.quality || '')) || downloads[0];
        if (hd?.url) {
          return {
            videoUrl: hd.url,
            title: json?.result?.title || json?.title || 'Facebook Video',
            quality: hd.quality || 'HD'
          };
        }
      }
      const direct = json?.result?.hd || json?.result?.sd || json?.hd || json?.sd || json?.url;
      if (direct) {
        return { videoUrl: direct, title: json?.result?.title || 'Facebook Video', quality: 'HD' };
      }
    }
  } catch {
    // Fallback to direct page extraction
  }

  const pageRes = await fetch(url, {
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      Accept: 'text/html,application/xhtml+xml'
    },
    signal: AbortSignal.timeout(12000)
  });
  if (!pageRes.ok) throw new Error(`Facebook HTTP ${pageRes.status}`);
  const html = await pageRes.text();

  const patterns = [
    /"browser_native_hd_url":"([^"]+)"/,
    /"playable_url_quality_hd":"([^"]+)"/,
    /"browser_native_sd_url":"([^"]+)"/,
    /"playable_url":"([^"]+)"/,
    /hd_src:"([^"]+)"/,
    /sd_src:"([^"]+)"/,
    /<meta[^>]+property=["']og:video(?::url)?["'][^>]+content=["']([^"']+)["']/i
  ];

  for (const rx of patterns) {
    const m = html.match(rx);
    if (m?.[1]) {
      const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
      return {
        videoUrl: unescapeFbUrl(m[1]),
        title: titleMatch?.[1]?.replace(/\s*\|\s*Facebook.*$/i, '').trim() || 'Facebook Video',
        quality: rx.source.includes('hd') ? 'HD' : 'SD'
      };
    }
  }

  throw new Error('Could not extract a downloadable video URL (post may be private).');
}

export default {
  command: 'facebook',
  aliases: ['fb', 'fbdl'],
  category: 'downloads',
  description: 'Download a public Facebook video or reel by URL.',
  usage: 'facebook <url>',

  async execute({ sock, m, from, text, prefix }) {
    const url = text.trim();
    if (!url || !/(facebook\.com|fb\.watch|fb\.com)/i.test(url)) {
      return sock.sendMessage(
        from,
        { text: `Provide a valid Facebook video URL.\nUsage: ${prefix}facebook https://www.facebook.com/watch/?v=...` },
        { quoted: m }
      );
    }

    try {
      await sock.sendMessage(from, { text: 'Fetching Facebook video...' }, { quoted: m });
      const data = await resolveFacebookVideo(url);

      return sock.sendMessage(
        from,
        {
          video: { url: data.videoUrl },
          caption: `*${data.title}*\nQuality: ${data.quality}`
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Facebook download failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
