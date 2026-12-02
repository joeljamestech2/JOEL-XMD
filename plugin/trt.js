export default {
  command: 'trt',
  aliases: ['translate', 'tr'],
  category: 'tools',
  description: 'Translate text or a replied message into any language.',
  usage: 'trt <lang_code> <text> (e.g. trt sw Hello world)',

  async execute({ sock, m, from, args, prefix }) {
    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
      quotedMsg?.conversation ||
      quotedMsg?.extendedTextMessage?.text ||
      quotedMsg?.imageMessage?.caption ||
      '';

    let targetLang = 'en';
    let sourceText = '';

    if (args.length > 0 && /^[a-z]{2,5}(-[a-z]{2,4})?$/i.test(args[0]) && (args.length > 1 || quotedText)) {
      targetLang = args[0].toLowerCase();
      sourceText = args.slice(1).join(' ').trim() || quotedText.trim();
    } else {
      sourceText = args.join(' ').trim() || quotedText.trim();
    }

    if (!sourceText) {
      return sock.sendMessage(
        from,
        { text: `Provide text or reply to a message.\nUsage: ${prefix}trt fr Good morning` },
        { quoted: m }
      );
    }

    try {
      const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(sourceText)}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`Translate HTTP ${res.status}`);

      const data = await res.json();
      const translated = Array.isArray(data?.[0])
        ? data[0].map((part) => part?.[0] || '').join('')
        : '';
      const detectedLang = data?.[2] || 'auto';

      if (!translated) throw new Error('Translation failed');

      return sock.sendMessage(
        from,
        { text: `*Translation (${detectedLang} -> ${targetLang})*\n\n${translated}` },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Translation error: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
