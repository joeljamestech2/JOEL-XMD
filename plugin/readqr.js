import { downloadContentFromMessage } from '@whiskeysockets/baileys';

async function streamToBuffer(stream) {
  const chunks = [];
  for await (const chunk of stream) {
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

export default {
  command: 'readqr',
  aliases: ['scanqr', 'decodeqr'],
  category: 'tools',
  description: 'Decode text or links from a QR code image.',
  usage: 'readqr (reply to or send a QR image)',

  async execute({ sock, m, from, prefix }) {
    const quotedImage =
      m.message?.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage;
    const imageMsg = m.message?.imageMessage || quotedImage;

    if (!imageMsg) {
      return sock.sendMessage(
        from,
        { text: `Reply to a QR code image or send one with ${prefix}readqr` },
        { quoted: m }
      );
    }

    try {
      const stream = await downloadContentFromMessage(imageMsg, 'image');
      const buffer = await streamToBuffer(stream);

      const form = new FormData();
      form.append('file', new Blob([buffer], { type: imageMsg.mimetype || 'image/png' }), 'qr.png');

      const res = await fetch('https://api.qrserver.com/v1/read-qr-code/', {
        method: 'POST',
        body: form
      });
      if (!res.ok) throw new Error(`Decode HTTP ${res.status}`);

      const json = await res.json();
      const symbol = json?.[0]?.symbol?.[0];
      if (!symbol || symbol.error || !symbol.data) {
        return sock.sendMessage(
          from,
          { text: 'No readable QR code found in this image.' },
          { quoted: m }
        );
      }

      return sock.sendMessage(
        from,
        { text: `*Decoded QR Content:*\n\n${symbol.data}` },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `QR scan failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
