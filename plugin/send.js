import { downloadContentFromMessage } from '@whiskeysockets/baileys';

function resolveTargetJid(raw, fallbackJid) {
  const cleaned = (raw || '').trim();
  if (!cleaned) return fallbackJid;
  if (cleaned.includes('@')) return cleaned;
  const digits = cleaned.replace(/\D/g, '');
  return digits.length >= 7 ? `${digits}@s.whatsapp.net` : fallbackJid;
}

function extractMediaOrText(msg) {
  const inner =
    msg?.viewOnceMessage?.message ||
    msg?.viewOnceMessageV2?.message ||
    msg?.viewOnceMessageV2Extension?.message ||
    msg;

  if (!inner) return null;
  if (inner.imageMessage) return { type: 'image', msg: inner.imageMessage, caption: inner.imageMessage.caption || '' };
  if (inner.videoMessage) return { type: 'video', msg: inner.videoMessage, caption: inner.videoMessage.caption || '' };
  if (inner.audioMessage) return { type: 'audio', msg: inner.audioMessage, ptt: Boolean(inner.audioMessage.ptt) };
  if (inner.stickerMessage) return { type: 'sticker', msg: inner.stickerMessage };
  if (inner.documentMessage) {
    return {
      type: 'document',
      msg: inner.documentMessage,
      mimetype: inner.documentMessage.mimetype || 'application/octet-stream',
      fileName: inner.documentMessage.fileName || 'file'
    };
  }
  const text = inner.conversation || inner.extendedTextMessage?.text || '';
  return text ? { type: 'text', text } : null;
}

export default {
  command: 'send',
  aliases: ['save', 'sendme'],
  category: 'owner',
  description: 'Save or send a replied status/media/text message to the current chat or a target JID.',
  usage: 'send [number|jid|dm] (reply to a message or status)',

  async execute({ sock, m, from, args, isOwner, config, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const item = extractMediaOrText(quoted);
    if (!item) {
      return sock.sendMessage(
        from,
        { text: `Reply to a status, media, or text message.\nUsage: ${prefix}send [number|dm]` },
        { quoted: m }
      );
    }

    const ownerDigits = (config.OWNER_NUMBER || '').replace(/\D/g, '');
    const ownerJid = ownerDigits ? `${ownerDigits}@s.whatsapp.net` : from;
    const target = args[0]?.toLowerCase() === 'dm' ? ownerJid : resolveTargetJid(args[0], from);

    try {
      if (item.type === 'text') {
        await sock.sendMessage(target, { text: item.text }, { rawFont: true });
      } else {
        const stream = await downloadContentFromMessage(item.msg, item.type);
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        const buffer = Buffer.concat(chunks);

        if (item.type === 'image') {
          await sock.sendMessage(target, { image: buffer, caption: item.caption });
        } else if (item.type === 'video') {
          await sock.sendMessage(target, { video: buffer, caption: item.caption });
        } else if (item.type === 'audio') {
          await sock.sendMessage(target, { audio: buffer, mimetype: 'audio/mpeg', ptt: item.ptt });
        } else if (item.type === 'sticker') {
          await sock.sendMessage(target, { sticker: buffer });
        } else if (item.type === 'document') {
          await sock.sendMessage(target, {
            document: buffer,
            mimetype: item.mimetype,
            fileName: item.fileName
          });
        }
      }

      if (target !== from) {
        return sock.sendMessage(from, { text: `Saved and sent to ${target}.` }, { quoted: m, rawFont: true });
      }
      return undefined;
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Send failed: ${err?.message || 'Unable to process media'}` },
        { quoted: m }
      );
    }
  }
};
