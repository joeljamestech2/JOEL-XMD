import { downloadContentFromMessage } from '@whiskeysockets/baileys';

function parseTargets(raw) {
  return (raw || '')
    .split(/[\s,]+/)
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => {
      if (item.includes('@')) return item;
      const digits = item.replace(/\D/g, '');
      return digits.length >= 7 ? `${digits}@s.whatsapp.net` : '';
    })
    .filter(Boolean);
}

export default {
  command: 'forward',
  aliases: ['fwd'],
  category: 'owner',
  description: 'Forward a replied text or media message to one or more numbers/JIDs.',
  usage: 'forward <number|jid,...> (reply to a message)',

  async execute({ sock, m, from, text, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    if (!quoted) {
      return sock.sendMessage(
        from,
        { text: `Reply to a message to forward.\nUsage: ${prefix}forward 255712345678` },
        { quoted: m }
      );
    }

    const targets = parseTargets(text);
    if (targets.length === 0) {
      return sock.sendMessage(
        from,
        { text: `Provide one or more target numbers or JIDs.\nUsage: ${prefix}forward 255712345678,120363...@g.us` },
        { quoted: m, rawFont: true }
      );
    }

    try {
      let payload = null;
      if (quoted.imageMessage) {
        const stream = await downloadContentFromMessage(quoted.imageMessage, 'image');
        const chunks = [];
        for await (const c of stream) chunks.push(c);
        payload = { image: Buffer.concat(chunks), caption: quoted.imageMessage.caption || '' };
      } else if (quoted.videoMessage) {
        const stream = await downloadContentFromMessage(quoted.videoMessage, 'video');
        const chunks = [];
        for await (const c of stream) chunks.push(c);
        payload = { video: Buffer.concat(chunks), caption: quoted.videoMessage.caption || '' };
      } else if (quoted.audioMessage) {
        const stream = await downloadContentFromMessage(quoted.audioMessage, 'audio');
        const chunks = [];
        for await (const c of stream) chunks.push(c);
        payload = { audio: Buffer.concat(chunks), mimetype: 'audio/mpeg', ptt: Boolean(quoted.audioMessage.ptt) };
      } else if (quoted.stickerMessage) {
        const stream = await downloadContentFromMessage(quoted.stickerMessage, 'sticker');
        const chunks = [];
        for await (const c of stream) chunks.push(c);
        payload = { sticker: Buffer.concat(chunks) };
      } else if (quoted.documentMessage) {
        const stream = await downloadContentFromMessage(quoted.documentMessage, 'document');
        const chunks = [];
        for await (const c of stream) chunks.push(c);
        payload = {
          document: Buffer.concat(chunks),
          mimetype: quoted.documentMessage.mimetype || 'application/octet-stream',
          fileName: quoted.documentMessage.fileName || 'forwarded-file'
        };
      } else {
        const body = quoted.conversation || quoted.extendedTextMessage?.text || '';
        if (body) payload = { text: body };
      }

      if (!payload) {
        return sock.sendMessage(from, { text: 'Unsupported quoted message type for forwarding.' }, { quoted: m });
      }

      let sent = 0;
      for (const jid of targets) {
        try {
          await sock.sendMessage(jid, payload, { rawFont: true });
          sent += 1;
        } catch {
          // Continue forwarding remaining targets
        }
      }

      return sock.sendMessage(
        from,
        { text: `Forwarded message to ${sent}/${targets.length} target(s).` },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Forward failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
