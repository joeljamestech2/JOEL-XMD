function extractTwoEmojis(input) {
  const cleaned = input.replace(/[+|/,]/g, ' ').trim();
  const segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });
  const graphemes = Array.from(segmenter.segment(cleaned), (s) => s.segment).filter(
    (g) => g.trim() && /\p{Extended_Pictographic}/u.test(g)
  );
  return graphemes.slice(0, 2);
}

export default {
  command: 'emomix',
  aliases: ['emojimix', 'mix'],
  category: 'converters',
  description: 'Combine two emojis into an Emoji Kitchen sticker.',
  usage: 'emomix <emoji1>+<emoji2> (e.g. emomix 😂+🔥)',

  async execute({ sock, m, from, text, prefix }) {
    const emojis = extractTwoEmojis(text);
    if (emojis.length < 2) {
      return sock.sendMessage(
        from,
        { text: `Provide two emojis to mix.\nUsage: ${prefix}emomix 😂+🔥` },
        { quoted: m }
      );
    }

    const [emoji1, emoji2] = emojis;
    const kitchenUrl = `https://emojik.vercel.app/s/${encodeURIComponent(emoji1)}_${encodeURIComponent(emoji2)}?size=512`;

    try {
      const checkRes = await fetch(kitchenUrl);
      if (!checkRes.ok) {
        return sock.sendMessage(
          from,
          { text: `No Emoji Kitchen mix found for ${emoji1} + ${emoji2}. Try another pair.` },
          { quoted: m }
        );
      }

      const webpRes = await fetch(
        `https://wsrv.nl/?url=${encodeURIComponent(kitchenUrl)}&output=webp`
      );

      if (webpRes.ok) {
        const stickerBuffer = Buffer.from(await webpRes.arrayBuffer());
        return sock.sendMessage(from, { sticker: stickerBuffer }, { quoted: m });
      }

      const pngBuffer = Buffer.from(await checkRes.arrayBuffer());
      return sock.sendMessage(
        from,
        { image: pngBuffer, caption: `${emoji1} + ${emoji2}` },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Emoji mix failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
