import { downloadContentFromMessage } from '@whiskeysockets/baileys';

function extractViewOnce(quoted) {
  if (!quoted) return null;
  const inner =
    quoted.viewOnceMessage?.message ||
    quoted.viewOnceMessageV2?.message ||
    quoted.viewOnceMessageV2Extension?.message ||
    quoted.ephemeralMessage?.message?.viewOnceMessageV2?.message ||
    quoted;

  if (inner.imageMessage) {
    return { type: 'image', msg: inner.imageMessage, caption: inner.imageMessage.caption || '' };
  }
  if (inner.videoMessage) {
    return { type: 'video', msg: inner.videoMessage, caption: inner.videoMessage.caption || '' };
  }
  if (inner.audioMessage) {
    return { type: 'audio', msg: inner.audioMessage, ptt: Boolean(inner.audioMessage.ptt) };
  }
  return null;
}

async function downloadMedia(msg, type) {
  try {
    const stream = await downloadContentFromMessage(msg, type);
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    return Buffer.concat(chunks);
  } catch {
    // Fallback if media decryption key or directPath requires direct URL fallback
    if (msg.url) {
      const res = await fetch(msg.url);
      if (res.ok) {
        const ab = await res.arrayBuffer();
        return Buffer.from(ab);
      }
    }
    throw new Error('No valid media URL or directPath present in message');
  }
}

export default {
  command: 'vv',
  aliases: ['rvo', 'viewonce'],
  category: 'owner',
  description: 'Reveal a replied view-once image, video, or voice note in the current chat.',
  usage: 'vv (reply to a view-once message)',

  async execute({ sock, m, from, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const vo = extractViewOnce(quoted);
    if (!vo) {
      return sock.sendMessage(
        from,
        { text: `Reply to a view-once image, video, or audio message.\nUsage: ${prefix}vv` },
        { quoted: m }
      );
    }

    try {
      const buffer = await downloadMedia(vo.msg, vo.type);

      if (vo.type === 'image') {
        return sock.sendMessage(from, { image: buffer, caption: vo.caption }, { quoted: m });
      }
      if (vo.type === 'video') {
        return sock.sendMessage(from, { video: buffer, caption: vo.caption }, { quoted: m });
      }
      return sock.sendMessage(from, { audio: buffer, mimetype: 'audio/mpeg', ptt: vo.ptt }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `View-once reveal failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
