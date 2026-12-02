export default {
  command: 'ebinary',
  aliases: ['tobinary', 'encodebinary'],
  category: 'converters',
  description: 'Encode plain text into 8-bit binary code.',
  usage: 'ebinary <text>',

  async execute({ sock, m, from, text, prefix }) {
    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
      quotedMsg?.conversation ||
      quotedMsg?.extendedTextMessage?.text ||
      '';
    const input = text.trim() || quotedText.trim();

    if (!input) {
      return sock.sendMessage(
        from,
        { text: `Provide text to encode into binary.\nUsage: ${prefix}ebinary Hello` },
        { quoted: m, rawFont: true }
      );
    }

    const bytes = Array.from(Buffer.from(input, 'utf8'));
    const encoded = bytes.map((b) => b.toString(2).padStart(8, '0')).join(' ');

    return sock.sendMessage(
      from,
      { text: `*Encoded Binary:*\n${encoded}` },
      { quoted: m, rawFont: true }
    );
  }
};
