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

async function uploadCatbox(buffer, mimeType, fileName) {
  const form = new FormData();
  form.append('reqtype', 'fileupload');
  form.append('fileToUpload', new Blob([buffer], { type: mimeType }), fileName);

  const res = await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: form });
  if (!res.ok) throw new Error(`Catbox HTTP ${res.status}`);
  const text = (await res.text()).trim();
  if (!text.startsWith('http')) throw new Error('Catbox upload rejected');
  return text;
}

async function uploadTmpfiles(buffer, mimeType, fileName) {
  const form = new FormData();
  form.append('file', new Blob([buffer], { type: mimeType }), fileName);

  const res = await fetch('https://tmpfiles.org/api/v1/upload', { method: 'POST', body: form });
  if (!res.ok) throw new Error(`tmpfiles HTTP ${res.status}`);
  const json = await res.json();
  const rawUrl = json?.data?.url;
  if (!rawUrl) throw new Error('tmpfiles did not return a URL');
  return rawUrl.replace('https://tmpfiles.org/', 'https://tmpfiles.org/dl/');
}

export default {
  command: 'tourl',
  aliases: ['mediatourl', 'fileurl'],
  category: 'tools',
  description: 'Convert any replied or attached media into a shareable URL with fallback host.',
  usage: 'tourl (reply to or send media)',

  async execute({ sock, m, from, prefix }) {
    const media = getMediaTarget(m);
    if (!media) {
      return sock.sendMessage(
        from,
        { text: `Reply to media or attach media with ${prefix}tourl` },
        { quoted: m }
      );
    }

    try {
      const stream = await downloadContentFromMessage(media.msg, media.type);
      const buffer = await streamToBuffer(stream);
      const fileName = media.fileName || `joel_${Date.now()}.${media.ext}`;
      const mimeType = media.msg.mimetype || 'application/octet-stream';

      let url;
      let host = 'catbox.moe';
      try {
        url = await uploadCatbox(buffer, mimeType, fileName);
      } catch {
        host = 'tmpfiles.org (60m)';
        url = await uploadTmpfiles(buffer, mimeType, fileName);
      }

      return sock.sendMessage(
        from,
        {
          text: `*File Converted to URL*\nHost: ${host}\nSize: ${(buffer.length / 1024).toFixed(1)} KB\nURL: ${url}`
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Failed to generate URL: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
