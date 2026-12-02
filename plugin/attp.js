const PALETTES = [
  { bg: '0f172a', fg: '38bdf8' },
  { bg: '18181b', fg: '4ade80' },
  { bg: '1e1b4b', fg: 'f472b6' },
  { bg: '09090b', fg: 'facc15' },
  { bg: '271216', fg: 'fb7185' }
];

function wrapLines(text, maxChars = 14) {
  const words = text.trim().split(/\s+/);
  const lines = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (`${current} ${word}`.length <= maxChars) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines.slice(0, 5).join('\n');
}

export default {
  command: 'attp',
  aliases: ['ttp', 'textsticker'],
  category: 'converters',
  description: 'Convert text or a replied message into a styled WhatsApp sticker.',
  usage: 'attp <text>',

  async execute({ sock, m, from, text, prefix }) {
    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
      quotedMsg?.conversation ||
      quotedMsg?.extendedTextMessage?.text ||
      '';
    const input = (text.trim() || quotedText.trim()).slice(0, 80);

    if (!input) {
      return sock.sendMessage(
        from,
        { text: `Provide text or reply to a message.\nUsage: ${prefix}attp JOEL XMD` },
        { quoted: m }
      );
    }

    try {
      const palette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
      const formatted = wrapLines(input);
      const stickerUrl = `https://placehold.co/512x512/${palette.bg}/${palette.fg}.webp?text=${encodeURIComponent(formatted)}&font=montserrat`;

      const res = await fetch(stickerUrl);
      if (!res.ok) throw new Error(`Sticker HTTP ${res.status}`);

      const webpBuffer = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(from, { sticker: webpBuffer }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `ATTP sticker failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
