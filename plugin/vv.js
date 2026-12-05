import { downloadContentFromMessage } from '@whiskeysockets/baileys';

function unwrapQuotedMessage(quoted) {
  if (!quoted) return null;
  let content = quoted;

  if (content.ephemeralMessage?.message) {
    content = content.ephemeralMessage.message;
  }
  if (content.viewOnceMessage?.message) {
    content = content.viewOnceMessage.message;
  }
  if (content.viewOnceMessageV2?.message) {
    content = content.viewOnceMessageV2.message;
  }
  if (content.viewOnceMessageV2Extension?.message) {
    content = content.viewOnceMessageV2Extension.message;
  }
  if (content.documentWithCaptionMessage?.message) {
    content = content.documentWithCaptionMessage.message;
  }

  return content;
}

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export default {
  command: 'vv',
  aliases: ['viewonce', 'antivv', 'rvo'],
  description: 'Reveal quoted view-once image, video, or audio',

  async execute({ sock, m, from, sender, isOwner, config }) {
    try {
      const contextInfo =
        m.message?.extendedTextMessage?.contextInfo ||
        m.message?.imageMessage?.contextInfo ||
        m.message?.videoMessage?.contextInfo ||
        m.message?.documentMessage?.contextInfo;

      const rawQuoted = contextInfo?.quotedMessage;
      if (!rawQuoted) {
        return await sock.sendMessage(
          from,
          { text: `Reply to a view-once image, video, or voice note with *${config.PREFIX}vv*` },
          { quoted: m }
        );
      }

      const inner = unwrapQuotedMessage(rawQuoted);

      const mediaMap = [
        { key: 'imageMessage', type: 'image' },
        { key: 'videoMessage', type: 'video' },
        { key: 'audioMessage', type: 'audio' }
      ];

      let mediaNode = null;
      let mediaType = null;

      for (const entry of mediaMap) {
        if (inner?.[entry.key]) {
          mediaNode = inner[entry.key];
          mediaType = entry.type;
          break;
        }
      }

      if (!mediaNode || !mediaType) {
        return await sock.sendMessage(
          from,
          { text: 'The quoted message does not contain supported view-once media.' },
          { quoted: m }
        );
      }

      const stream = await downloadContentFromMessage(mediaNode, mediaType);
      const buffer = await streamToBuffer(stream);

      const caption = mediaNode.caption || '';

      // Send to owner's private chat if executed by owner in a group/chat, otherwise reply in current chat
      const targetJid = isOwner && from !== sender ? sender : from;

      if (mediaType === 'image') {
        await sock.sendMessage(
          targetJid,
          { image: buffer, caption },
          { quoted: m, rawFont: true }
        );
      } else if (mediaType === 'video') {
        await sock.sendMessage(
          targetJid,
          { video: buffer, caption },
          { quoted: m, rawFont: true }
        );
      } else if (mediaType === 'audio') {
        await sock.sendMessage(
          targetJid,
          {
            audio: buffer,
            mimetype: mediaNode.mimetype || 'audio/ogg; codecs=opus',
            ptt: Boolean(mediaNode.ptt)
          },
          { quoted: m, rawFont: true }
        );
      }
    } catch (err) {
      console.error('[VV PLUGIN ERROR]', err);
      await sock.sendMessage(
        from,
        { text: 'Failed to download or decrypt the view-once media.' },
        { quoted: m }
      );
    }
  }
};
