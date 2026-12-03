import { downloadContentFromMessage } from '@whiskeysockets/baileys';

function unwrapQuotedMessage(quoted) {
  let curr = quoted;
  let wrapped = false;

  while (curr && typeof curr === 'object') {
    if (curr.ephemeralMessage?.message) {
      curr = curr.ephemeralMessage.message;
      wrapped = true;
      continue;
    }
    if (curr.viewOnceMessage?.message) {
      curr = curr.viewOnceMessage.message;
      wrapped = true;
      continue;
    }
    if (curr.viewOnceMessageV2?.message) {
      curr = curr.viewOnceMessageV2.message;
      wrapped = true;
      continue;
    }
    if (curr.viewOnceMessageV2Extension?.message) {
      curr = curr.viewOnceMessageV2Extension.message;
      wrapped = true;
      continue;
    }
    break;
  }

  return { inner: curr, wrapped };
}

function extractViewOnce(quoted) {
  if (!quoted) return null;
  const { inner, wrapped } = unwrapQuotedMessage(quoted);
  if (!inner || typeof inner !== 'object') return null;

  if (inner.imageMessage && (inner.imageMessage.viewOnce || wrapped)) {
    return {
      type: 'image',
      msg: inner.imageMessage,
      caption: inner.imageMessage.caption || '',
      mimetype: inner.imageMessage.mimetype || 'image/jpeg'
    };
  }
  if (inner.videoMessage && (inner.videoMessage.viewOnce || wrapped)) {
    return {
      type: 'video',
      msg: inner.videoMessage,
      caption: inner.videoMessage.caption || '',
      mimetype: inner.videoMessage.mimetype || 'video/mp4'
    };
  }
  if (inner.audioMessage && (inner.audioMessage.viewOnce || wrapped)) {
    const ptt = Boolean(inner.audioMessage.ptt);
    return {
      type: 'audio',
      msg: inner.audioMessage,
      ptt,
      mimetype: inner.audioMessage.mimetype || (ptt ? 'audio/ogg; codecs=opus' : 'audio/mpeg')
    };
  }
  return null;
}

function getQuotedFromMessage(m) {
  const msg = m?.message;
  if (!msg) return null;
  return (
    msg.extendedTextMessage?.contextInfo?.quotedMessage ||
    msg.imageMessage?.contextInfo?.quotedMessage ||
    msg.videoMessage?.contextInfo?.quotedMessage ||
    msg.audioMessage?.contextInfo?.quotedMessage ||
    null
  );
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

    const quoted = getQuotedFromMessage(m);
    const vo = extractViewOnce(quoted);
    if (!vo) {
      return sock.sendMessage(
        from,
        { text: `Reply to a view-once image, video, or audio message.\nUsage: ${prefix}vv` },
        { quoted: m }
      );
    }

    try {
      const stream = await downloadContentFromMessage(vo.msg, vo.type);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const buffer = Buffer.concat(chunks);

      if (!buffer.length) {
        throw new Error('Downloaded media stream was empty.');
      }

      if (vo.type === 'image') {
        return sock.sendMessage(
          from,
          { image: buffer, mimetype: vo.mimetype, caption: vo.caption },
          { quoted: m }
        );
      }
      if (vo.type === 'video') {
        return sock.sendMessage(
          from,
          { video: buffer, mimetype: vo.mimetype, caption: vo.caption },
          { quoted: m }
        );
      }
      return sock.sendMessage(
        from,
        { audio: buffer, mimetype: vo.mimetype, ptt: vo.ptt },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `View-once reveal failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
