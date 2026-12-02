async function downloadTikTok(url) {
  const res = await fetch(`https://www.tikwm.com/api/?url=${encodeURIComponent(url)}&hd=1`, {
    signal: AbortSignal.timeout(15000)
  });
  const json = await res.json();
  const data = json?.data;
  if (json?.code !== 0 || !data) throw new Error('TikTok resolution failed');
  if (Array.isArray(data.images) && data.images.length > 0) {
    return { type: 'image', url: data.images[0], caption: data.title || 'TikTok Photo' };
  }
  return { type: 'video', url: data.hdplay || data.play || data.wmplay, caption: data.title || 'TikTok Video' };
}

async function downloadTwitter(url) {
  const m = url.match(/(?:twitter\.com|x\.com)\/([^/]+)\/status\/(\d+)/i);
  if (!m) throw new Error('Invalid X/Twitter post URL');
  const res = await fetch(`https://api.fxtwitter.com/${m[1]}/status/${m[2]}`, { signal: AbortSignal.timeout(12000) });
  if (!res.ok) throw new Error(`Twitter HTTP ${res.status}`);
  const json = await res.json();
  const v = json?.tweet?.media?.videos?.[0]?.url;
  if (v) return { type: 'video', url: v, caption: json?.tweet?.text || 'X/Twitter Video' };
  const p = json?.tweet?.media?.photos?.[0]?.url;
  if (p) return { type: 'image', url: p, caption: json?.tweet?.text || 'X/Twitter Image' };
  throw new Error('No media found in post');
}

async function downloadPinterest(url) {
  const res = await fetch(url, {
    redirect: 'follow',
    headers: { 'User-Agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(15000)
  });
  const html = await res.text();
  const vid = html.match(/https:\/\/v\d*\.pinimg\.com\/videos\/[^"'\\\s<>]+\.mp4/i)?.[0];
  if (vid) return { type: 'video', url: vid, caption: 'Pinterest Video' };
  const img =
    html.match(/https:\/\/i\.pinimg\.com\/originals\/[^"'\\\s<>]+\.(?:jpe?g|png|webp|gif)/i)?.[0] ||
    html.match(/https:\/\/i\.pinimg\.com\/736x\/[^"'\\\s<>]+\.(?:jpe?g|png|webp|gif)/i)?.[0];
  if (img) return { type: 'image', url: img, caption: 'Pinterest Image' };
  throw new Error('Could not extract Pinterest media');
}

async function downloadGenericApi(endpoint, label) {
  const res = await fetch(endpoint, { signal: AbortSignal.timeout(14000) });
  if (!res.ok) throw new Error(`${label} API HTTP ${res.status}`);
  const json = await res.json();
  const dl =
    json?.result?.download_url ||
    json?.result?.hd ||
    json?.result?.downloads?.[0]?.url ||
    json?.result?.url ||
    json?.data?.[0]?.url ||
    json?.downloadUrl ||
    json?.url;
  if (!dl) throw new Error(`No downloadable media found for ${label}`);
  const isImage = /\.(jpe?g|png|webp)(\?|$)/i.test(dl);
  return { type: isImage ? 'image' : 'video', url: dl, caption: `${label} Download` };
}

export default {
  command: 'smedia',
  aliases: ['alldl', 'autolinkdl'],
  category: 'downloads',
  description: 'Auto-detect a social media link (TikTok, IG, FB, X, Pinterest, YouTube) and download it.',
  usage: 'smedia <url>',

  async execute({ sock, m, from, text, prefix }) {
    const url = text.trim();
    if (!url || !/^https?:\/\//i.test(url)) {
      return sock.sendMessage(
        from,
        {
          text: `Provide a supported social media URL (TikTok, Instagram, Facebook, X/Twitter, Pinterest, YouTube).\nUsage: ${prefix}smedia https://...`
        },
        { quoted: m }
      );
    }

    try {
      await sock.sendMessage(from, { text: 'Detecting platform and fetching media...' }, { quoted: m });
      let media;

      if (/(tiktok\.com|vt\.tiktok\.com|vm\.tiktok\.com)/i.test(url)) {
        media = await downloadTikTok(url);
      } else if (/(twitter\.com|x\.com)/i.test(url)) {
        media = await downloadTwitter(url);
      } else if (/(pinterest\.|pin\.it)/i.test(url)) {
        media = await downloadPinterest(url);
      } else if (/instagram\.com/i.test(url)) {
        media = await downloadGenericApi(`https://apis.davidcyriltech.my.id/instagram?url=${encodeURIComponent(url)}`, 'Instagram');
      } else if (/(facebook\.com|fb\.watch|fb\.com)/i.test(url)) {
        media = await downloadGenericApi(`https://apis.davidcyriltech.my.id/facebook?url=${encodeURIComponent(url)}`, 'Facebook');
      } else if (/(youtube\.com|youtu\.be)/i.test(url)) {
        media = await downloadGenericApi(`https://apis.davidcyriltech.my.id/download/ytmp4?url=${encodeURIComponent(url)}`, 'YouTube');
      } else {
        throw new Error('Unsupported platform URL.');
      }

      if (media.type === 'image') {
        return sock.sendMessage(from, { image: { url: media.url }, caption: media.caption }, { quoted: m, rawFont: true });
      }
      return sock.sendMessage(from, { video: { url: media.url }, caption: media.caption }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Social media download failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
