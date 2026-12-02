import { downloadContentFromMessage } from '@whiskeysockets/baileys';

function extractViewOnce(quoted) {
  if (!quoted) return null;
  const inner =
    quoted.viewOnceMessage?.message ||
    quoted.viewOnceMessageV2?.message ||
    quoted.viewOnceMessageV2Extension?.message ||
    quoted;

  if (inner.imageMessage && (inner.imageMessage.viewOnce || quoted !== inner)) {
    return { type: 'image', msg: inner.imageMessage, caption: inner.imageMessage.caption || '' };
  }
  if (inner.videoMessage && (inner.videoMessage.viewOnce || quoted !== inner)) {
    return { type: 'video', msg: inner.videoMessage, caption: inner.videoMessage.caption || '' };
  }
  if (inner.audioMessage && (inner.audioMessage.viewOnce || quoted !== inner)) {
    return { type: 'audio', msg: inner.audioMessage, ptt: Boolean(inner.audioMessage.ptt) };
  }
  return null;
}

export default {
  command: 'vv2',
  aliases: ['rvoself'],
  category: 'owner',
  description: 'Reveal a replied view-once message to the bot self-chat privately.',
  usage: 'vv2 (reply to a view-once message)',

  async execute({ sock, m, from, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const vo = extractViewOnce(quoted);
    if (!vo) {
      return sock.sendMessage(
        from,
        { text: `Reply to a view-once image, video, or audio message.\nUsage: ${prefix}vv2` },
        { quoted: m }
      );
    }

    const botDigits = (sock.user?.id || '').split(':')[0].split('@')[0];
    const selfJid = botDigits ? `${botDigits}@s.whatsapp.net` : from;

    try {
      const stream = await downloadContentFromMessage(vo.msg, vo.type);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const buffer = Buffer.concat(chunks);

      if (vo.type === 'image') {
        await sock.sendMessage(selfJid, { image: buffer, caption: vo.caption });
      } else if (vo.type === 'video') {
        await sock.sendMessage(selfJid, { video: buffer, caption: vo.caption });
      } else {
        await sock.sendMessage(selfJid, { audio: buffer, mimetype: 'audio/mpeg', ptt: vo.ptt });
      }

      if (selfJid !== from) {
        return sock.sendMessage(from, { text: 'View-once saved to your linked self-chat.' }, { quoted: m });
      }
      return undefined;
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `VV2 failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
