export default {
  command: 'binary',
  aliases: ['frombinary', 'decodebinary'],
  category: 'converters',
  description: 'Decode 8-bit binary code back into readable text.',
  usage: 'binary <01001000 01101001>',

  async execute({ sock, m, from, text, prefix }) {
    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
      quotedMsg?.conversation ||
      quotedMsg?.extendedTextMessage?.text ||
      '';
    const raw = (text.trim() || quotedText.trim());

    if (!raw) {
      return sock.sendMessage(
        from,
        { text: `Provide binary digits or reply to binary text.\nUsage: ${prefix}binary 01001000 01101001` },
        { quoted: m, rawFont: true }
      );
    }

    const cleaned = raw.replace(/\s+/g, '');
    if (!/^[01]+$/.test(cleaned)) {
      return sock.sendMessage(
        from,
        { text: 'Input must contain only 0, 1, and spaces.' },
        { quoted: m }
      );
    }

    const chunks = raw.includes(' ')
      ? raw.trim().split(/\s+/)
      : cleaned.match(/.{1,8}/g) || [];

    if (chunks.some((c) => c.length !== 8 || !/^[01]{8}$/.test(c))) {
      return sock.sendMessage(
        from,
        { text: 'Each binary byte must be 8 bits long (e.g. 01001000 01101001).' },
        { quoted: m, rawFont: true }
      );
    }

    const bytes = chunks.map((byte) => parseInt(byte, 2));
    const decoded = Buffer.from(bytes).toString('utf8');

    return sock.sendMessage(
      from,
      { text: `*Decoded Text:*\n${decoded}` },
      { quoted: m, rawFont: true }
    );
  }
};
