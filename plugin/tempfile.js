import { downloadContentFromMessage } from '@whiskeysockets/baileys';

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

function getMediaTarget(m) {
  const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  const source = quoted || m.message || {};

  if (source.imageMessage) return { msg: source.imageMessage, type: 'image', ext: 'jpg' };
  if (source.videoMessage) return { msg: source.videoMessage, type: 'video', ext: 'mp4' };
  if (source.audioMessage) return { msg: source.audioMessage, type: 'audio', ext: 'mp3' };
  if (source.stickerMessage) return { msg: source.stickerMessage, type: 'sticker', ext: 'webp' };
  if (source.documentMessage) {
    const fileName = source.documentMessage.fileName || 'file.bin';
    return { msg: source.documentMessage, type: 'document', ext: fileName.split('.').pop() || 'bin', fileName };
  }
  return null;
}

export default {
  command: 'tempfile',
  aliases: ['tempupload', 'uploadtemp'],
  category: 'tools',
  description: 'Upload media or text to a temporary file hosting link (60 min expiry).',
  usage: 'tempfile (reply to media or pass text)',

  async execute({ sock, m, from, text, prefix }) {
    const media = getMediaTarget(m);

    if (!media && !text.trim()) {
      return sock.sendMessage(
        from,
        { text: `Reply to any media file or pass text.\nUsage: ${prefix}tempfile (reply to file)` },
        { quoted: m }
      );
    }

    try {
      let buffer;
      let fileName;
      let mimeType;

      if (media) {
        const stream = await downloadContentFromMessage(media.msg, media.type);
        buffer = await streamToBuffer(stream);
        fileName = media.fileName || `joelxmd_${Date.now()}.${media.ext}`;
        mimeType = media.msg.mimetype || 'application/octet-stream';
      } else {
        buffer = Buffer.from(text.trim(), 'utf8');
        fileName = `note_${Date.now()}.txt`;
        mimeType = 'text/plain';
      }

      const form = new FormData();
      form.append('file', new Blob([buffer], { type: mimeType }), fileName);

      const res = await fetch('https://tmpfiles.org/api/v1/upload', {
        method: 'POST',
        body: form
      });
      if (!res.ok) throw new Error(`Upload HTTP ${res.status}`);

      const json = await res.json();
      const rawUrl = json?.data?.url;
      if (!rawUrl) throw new Error('No URL returned by tmpfiles.org');

      const directUrl = rawUrl.replace('https://tmpfiles.org/', 'https://tmpfiles.org/dl/');
      return sock.sendMessage(
        from,
        {
          text: [
            '*Temporary File Uploaded*',
            `File: ${fileName}`,
            `Page: ${rawUrl}`,
            `Direct: ${directUrl}`,
            'Expires in 60 minutes.'
          ].join('\n')
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Temp upload failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
