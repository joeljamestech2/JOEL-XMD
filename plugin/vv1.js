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
  command: 'vv1',
  aliases: ['rvodm'],
  category: 'owner',
  description: 'Reveal a replied view-once message privately to the owner DM.',
  usage: 'vv1 (reply to a view-once message)',

  async execute({ sock, m, from, isOwner, config, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const ctx = m.message?.extendedTextMessage?.contextInfo;
    const vo = extractViewOnce(ctx?.quotedMessage);
    if (!vo) {
      return sock.sendMessage(
        from,
        { text: `Reply to a view-once image, video, or audio message.\nUsage: ${prefix}vv1` },
        { quoted: m }
      );
    }

    const ownerDigits = (config.OWNER_NUMBER || '').replace(/\D/g, '');
    const botDigits = (sock.user?.id || '').split(':')[0].split('@')[0];
    const ownerJid = ownerDigits ? `${ownerDigits}@s.whatsapp.net` : botDigits ? `${botDigits}@s.whatsapp.net` : from;

    try {
      const stream = await downloadContentFromMessage(vo.msg, vo.type);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const buffer = Buffer.concat(chunks);
      const origin = ctx?.participant ? `From: @${ctx.participant.split('@')[0]}` : `Chat: ${from}`;
      const caption = [vo.caption, origin].filter(Boolean).join('\n\n');

      if (vo.type === 'image') {
        await sock.sendMessage(ownerJid, {
          image: buffer,
          caption,
          mentions: ctx?.participant ? [ctx.participant] : []
        });
      } else if (vo.type === 'video') {
        await sock.sendMessage(ownerJid, {
          video: buffer,
          caption,
          mentions: ctx?.participant ? [ctx.participant] : []
        });
      } else {
        await sock.sendMessage(ownerJid, { audio: buffer, mimetype: 'audio/mpeg', ptt: vo.ptt });
      }

      if (ownerJid !== from) {
        return sock.sendMessage(from, { text: 'View-once saved privately to owner DM.' }, { quoted: m });
      }
      return undefined;
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `VV1 failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
