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

function resolveTarget(raw, fallback) {
  const val = (raw || '').trim();
  if (!val) return fallback;
  if (val.includes('@')) return val;
  const digits = val.replace(/\D/g, '');
  return digits.length >= 7 ? `${digits}@s.whatsapp.net` : fallback;
}

export default {
  command: 'vv3',
  aliases: ['vvsend'],
  category: 'owner',
  description: 'Reveal a view-once message with origin metadata or send it to a target JID/number.',
  usage: 'vv3 [number|jid] (reply to a view-once message)',

  async execute({ sock, m, from, args, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const ctx = m.message?.extendedTextMessage?.contextInfo;
    const vo = extractViewOnce(ctx?.quotedMessage);
    if (!vo) {
      return sock.sendMessage(
        from,
        { text: `Reply to a view-once image, video, or audio message.\nUsage: ${prefix}vv3 [number|jid]` },
        { quoted: m }
      );
    }

    const target = resolveTarget(args[0], from);

    try {
      const stream = await downloadContentFromMessage(vo.msg, vo.type);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      const buffer = Buffer.concat(chunks);

      const senderTag = ctx?.participant ? `@${ctx.participant.split('@')[0]}` : 'Direct Chat';
      const metaCaption = [
        `*View-Once Extracted*`,
        `Type: ${vo.type.toUpperCase()}`,
        `Sender: ${senderTag}`,
        `Chat: ${from}`,
        vo.caption ? `Caption: ${vo.caption}` : ''
      ]
        .filter(Boolean)
        .join('\n');

      const mentions = ctx?.participant ? [ctx.participant] : [];

      if (vo.type === 'image') {
        await sock.sendMessage(target, { image: buffer, caption: metaCaption, mentions }, { rawFont: true });
      } else if (vo.type === 'video') {
        await sock.sendMessage(target, { video: buffer, caption: metaCaption, mentions }, { rawFont: true });
      } else {
        await sock.sendMessage(target, { audio: buffer, mimetype: 'audio/mpeg', ptt: vo.ptt });
        await sock.sendMessage(target, { text: metaCaption, mentions }, { rawFont: true });
      }

      if (target !== from) {
        return sock.sendMessage(from, { text: `View-once forwarded to ${target}.` }, { quoted: m, rawFont: true });
      }
      return undefined;
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `VV3 failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
