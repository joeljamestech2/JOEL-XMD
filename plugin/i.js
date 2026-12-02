export default {
  command: 'i',
  aliases: ['inspectmsg', 'msginfo'],
  category: 'tools',
  description: 'Inspect technical metadata of the current or replied WhatsApp message.',
  usage: 'i (reply to any message)',

  async execute({ sock, m, from, sender }) {
    const ctx = m.message?.extendedTextMessage?.contextInfo;
    const targetMsg = ctx?.quotedMessage || m.message || {};
    const msgId = ctx?.stanzaId || m.key.id || 'N/A';
    const targetSender = ctx?.participant || sender;
    const msgType = Object.keys(targetMsg).find((k) => k !== 'messageContextInfo') || 'unknown';
    const media = targetMsg[msgType];

    const lines = [
      '*Message Inspector*',
      `Type: ${msgType}`,
      `Message ID: ${msgId}`,
      `Chat JID: ${from}`,
      `Sender JID: ${targetSender}`
    ];

    if (media && typeof media === 'object') {
      if (media.mimetype) lines.push(`MIME: ${media.mimetype}`);
      if (media.fileLength) {
        const sizeKb = (Number(media.fileLength) / 1024).toFixed(1);
        lines.push(`Size: ${sizeKb} KB`);
      }
      if (media.seconds) lines.push(`Duration: ${media.seconds}s`);
      if (media.fileName) lines.push(`Filename: ${media.fileName}`);
    }

    return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
  }
};
