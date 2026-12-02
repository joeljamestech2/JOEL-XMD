export default {
  command: 'shortenerurl',
  aliases: ['shorturl', 'tinyurl', 'shorten'],
  category: 'tools',
  description: 'Shorten a long URL into a compact shareable link.',
  usage: 'shortenerurl <https://example.com/...>',

  async execute({ sock, m, from, args, prefix }) {
    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
      quotedMsg?.conversation ||
      quotedMsg?.extendedTextMessage?.text ||
      '';
    let targetUrl = (args[0] || quotedText).trim();

    if (!targetUrl) {
      return sock.sendMessage(
        from,
        { text: `Provide a URL to shorten.\nUsage: ${prefix}shortenerurl https://github.com/joeljamestech2/JOEL-XMD` },
        { quoted: m, rawFont: true }
      );
    }

    if (!/^https?:\/\//i.test(targetUrl)) {
      targetUrl = `https://${targetUrl}`;
    }

    try {
      const parsed = new URL(targetUrl);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('Invalid protocol');
      }

      const res = await fetch(
        `https://tinyurl.com/api-create.php?url=${encodeURIComponent(parsed.href)}`
      );
      if (!res.ok) throw new Error(`Shortener HTTP ${res.status}`);

      const shortUrl = (await res.text()).trim();
      if (!shortUrl.startsWith('http')) {
        throw new Error('Shortener returned an invalid URL');
      }

      return sock.sendMessage(
        from,
        {
          text: `*Shortened URL:*\n${shortUrl}\n\nOriginal:\n${parsed.href}`
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `URL shorten failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
