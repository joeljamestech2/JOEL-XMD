const MAX_DIRECT_GDRIVE_BYTES = 75 * 1024 * 1024;

function extractDriveId(url) {
  const patterns = [
    /\/file\/d\/([a-zA-Z0-9_-]+)/,
    /\/folders\/([a-zA-Z0-9_-]+)/,
    /[?&]id=([a-zA-Z0-9_-]+)/
  ];
  for (const rx of patterns) {
    const m = url.match(rx);
    if (m?.[1]) return m[1];
  }
  return null;
}

export default {
  command: 'gdrive',
  aliases: ['gd', 'gdrivedl'],
  category: 'downloads',
  description: 'Download a shared public Google Drive file by URL.',
  usage: 'gdrive <url>',

  async execute({ sock, m, from, text, prefix }) {
    const url = text.trim();
    if (!url || !/drive\.google\.com/i.test(url)) {
      return sock.sendMessage(
        from,
        { text: `Provide a valid Google Drive file URL.\nUsage: ${prefix}gdrive https://drive.google.com/file/d/.../view` },
        { quoted: m }
      );
    }

    const fileId = extractDriveId(url);
    if (!fileId) {
      return sock.sendMessage(from, { text: 'Could not find a Google Drive file ID in that URL.' }, { quoted: m });
    }

    try {
      await sock.sendMessage(from, { text: 'Fetching Google Drive file...' }, { quoted: m });

      const directUrl = `https://drive.usercontent.google.com/download?id=${encodeURIComponent(fileId)}&export=download&confirm=t`;
      const res = await fetch(directUrl, {
        redirect: 'follow',
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        signal: AbortSignal.timeout(45000)
      });

      const contentType = res.headers.get('content-type') || 'application/octet-stream';
      const contentDisp = res.headers.get('content-disposition') || '';
      const nameMatch = contentDisp.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
      const fileName = decodeURIComponent(nameMatch?.[1] || `gdrive_${fileId}`);
      const lengthHeader = Number(res.headers.get('content-length') || 0);

      if (!res.ok || contentType.includes('text/html')) {
        const apiRes = await fetch(`https://apis.davidcyriltech.my.id/gdrive?url=${encodeURIComponent(url)}`, {
          signal: AbortSignal.timeout(12000)
        }).catch(() => null);
        if (apiRes?.ok) {
          const json = await apiRes.json();
          const dl = json?.downloadUrl || json?.result?.downloadUrl;
          if (dl) {
            return sock.sendMessage(
              from,
              { text: `*Google Drive File*\nName: ${json?.fileName || fileName}\nDirect URL: ${dl}` },
              { quoted: m, rawFont: true }
            );
          }
        }
        throw new Error('File may require confirmation, exceed direct download size, or is not publicly shared.');
      }

      if (lengthHeader > MAX_DIRECT_GDRIVE_BYTES) {
        return sock.sendMessage(
          from,
          { text: `*${fileName}*\nFile exceeds 75 MB direct send limit.\nDirect URL: ${directUrl}` },
          { quoted: m, rawFont: true }
        );
      }

      const buffer = Buffer.from(await res.arrayBuffer());
      if (buffer.length > MAX_DIRECT_GDRIVE_BYTES) {
        return sock.sendMessage(
          from,
          { text: `*${fileName}*\nFile exceeds 75 MB direct send limit.\nDirect URL: ${directUrl}` },
          { quoted: m, rawFont: true }
        );
      }

      const sizeMb = (buffer.length / (1024 * 1024)).toFixed(2);
      return sock.sendMessage(
        from,
        {
          document: buffer,
          mimetype: contentType,
          fileName,
          caption: `*${fileName}*\nSize: ${sizeMb} MB`
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Google Drive download failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
