export default {
  command: 'qr',
  aliases: ['qrcode'],
  category: 'tools',
  description: 'Generate a QR code image from text or a URL.',
  usage: 'qr <text_or_url>',

  async execute({ sock, m, from, text, prefix }) {
    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
      quotedMsg?.conversation ||
      quotedMsg?.extendedTextMessage?.text ||
      '';
    const content = text.trim() || quotedText.trim();

    if (!content) {
      return sock.sendMessage(
        from,
        { text: `Provide text or a URL to encode.\nUsage: ${prefix}qr https://github.com/joeljamestech2/JOEL-XMD` },
        { quoted: m, rawFont: true }
      );
    }

    try {
      const apiUrl = `https://api.qrserver.com/v1/create-qr-code/?size=512x512&margin=16&data=${encodeURIComponent(content)}`;
      const res = await fetch(apiUrl);
      if (!res.ok) throw new Error(`QR HTTP ${res.status}`);

      const buffer = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(
        from,
        {
          image: buffer,
          caption: `QR Code for:\n${content}`
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `QR generation failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
