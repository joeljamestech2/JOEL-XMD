const MAX_DIRECT_MF_BYTES = 75 * 1024 * 1024;

function decodeHtmlEntities(str = '') {
  return str
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
}

async function resolveMediaFire(url) {
  const pageRes = await fetch(url, {
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
    signal: AbortSignal.timeout(15000)
  });

  if (pageRes.ok) {
    const html = await pageRes.text();
    const linkMatch =
      html.match(/aria-label="Download file"[^>]*href="([^"]+)"/i) ||
      html.match(/href="(https?:\/\/download\d*\.mediafire\.com\/[^"]+)"/i);

    if (linkMatch?.[1]) {
      const downloadUrl = decodeHtmlEntities(linkMatch[1]);
      const nameMatch =
        html.match(/class="dl-btn-label"[^>]*title="([^"]+)"/i) ||
        html.match(/<div class="filename">([^<]+)<\/div>/i);
      const sizeMatch = html.match(/Download\s*\(([^)]+)\)/i);
      const fileName = decodeHtmlEntities(nameMatch?.[1]?.trim() || downloadUrl.split('/').pop()?.split('?')[0] || 'mediafire_file');
      return {
        downloadUrl,
        fileName,
        sizeLabel: sizeMatch?.[1] || 'Unknown'
      };
    }
  }

  const apiRes = await fetch(`https://apis.davidcyriltech.my.id/mediafire?url=${encodeURIComponent(url)}`, {
    signal: AbortSignal.timeout(12000)
  });
  if (apiRes.ok) {
    const json = await apiRes.json();
    const dl = json?.downloadLink || json?.result?.downloadLink || json?.url;
    if (dl) {
      return {
        downloadUrl: dl,
        fileName: json?.fileName || json?.result?.fileName || 'mediafire_file',
        sizeLabel: json?.size || json?.result?.size || 'Unknown'
      };
    }
  }

  throw new Error('Could not extract a direct MediaFire download link.');
}

export default {
  command: 'mediafire',
  aliases: ['mf', 'mfire'],
  category: 'downloads',
  description: 'Download files from a MediaFire URL.',
  usage: 'mediafire <url>',

  async execute({ sock, m, from, text, prefix }) {
    const url = text.trim();
    if (!url || !/mediafire\.com/i.test(url)) {
      return sock.sendMessage(
        from,
        { text: `Provide a valid MediaFire link.\nUsage: ${prefix}mediafire https://www.mediafire.com/file/...` },
        { quoted: m }
      );
    }

    try {
      await sock.sendMessage(from, { text: 'Resolving MediaFire link...' }, { quoted: m });
      const info = await resolveMediaFire(url);
      const headRes = await fetch(info.downloadUrl, { method: 'HEAD', signal: AbortSignal.timeout(10000) }).catch(() => null);
      const contentLength = Number(headRes?.headers?.get('content-length') || 0);
      const mime = headRes?.headers?.get('content-type') || 'application/octet-stream';

      const caption = `*${info.fileName}*\nSize: ${info.sizeLabel}`;

      if (contentLength > MAX_DIRECT_MF_BYTES) {
        return sock.sendMessage(
          from,
          { text: `${caption}\n\nFile exceeds 75 MB direct send limit.\nDirect URL: ${info.downloadUrl}` },
          { quoted: m, rawFont: true }
        );
      }

      const fileRes = await fetch(info.downloadUrl, { signal: AbortSignal.timeout(45000) });
      if (!fileRes.ok) {
        return sock.sendMessage(
          from,
          { text: `${caption}\nDirect URL: ${info.downloadUrl}` },
          { quoted: m, rawFont: true }
        );
      }

      const buffer = Buffer.from(await fileRes.arrayBuffer());
      if (buffer.length > MAX_DIRECT_MF_BYTES) {
        return sock.sendMessage(
          from,
          { text: `${caption}\nDirect URL: ${info.downloadUrl}` },
          { quoted: m, rawFont: true }
        );
      }

      return sock.sendMessage(
        from,
        {
          document: buffer,
          mimetype: mime,
          fileName: info.fileName,
          caption
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `MediaFire download failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
