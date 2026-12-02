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
  command: 'url2',
  aliases: ['litterbox', 'upload2'],
  category: 'tools',
  description: 'Upload media to a 72-hour Litterbox CDN URL.',
  usage: 'url2 (reply to or send media)',

  async execute({ sock, m, from, prefix }) {
    const media = getMediaTarget(m);
    if (!media) {
      return sock.sendMessage(
        from,
        { text: `Reply to media or send media with ${prefix}url2` },
        { quoted: m }
      );
    }

    try {
      const stream = await downloadContentFromMessage(media.msg, media.type);
      const buffer = await streamToBuffer(stream);
      const fileName = media.fileName || `joel_${Date.now()}.${media.ext}`;

      const form = new FormData();
      form.append('reqtype', 'fileupload');
      form.append('time', '72h');
      form.append(
        'fileToUpload',
        new Blob([buffer], { type: media.msg.mimetype || 'application/octet-stream' }),
        fileName
      );

      const res = await fetch('https://litterbox.catbox.moe/resources/internals/api.php', {
        method: 'POST',
        body: form
      });
      if (!res.ok) throw new Error(`Litterbox HTTP ${res.status}`);

      const uploadedUrl = (await res.text()).trim();
      if (!uploadedUrl.startsWith('http')) {
        throw new Error(uploadedUrl || 'Upload failed');
      }

      return sock.sendMessage(
        from,
        {
          text: `*Temporary CDN URL (72h)*\nSize: ${(buffer.length / 1024).toFixed(1)} KB\nURL: ${uploadedUrl}`
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Upload failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
