export default {
  command: 'say',
  aliases: ['speak', 'voice'],
  category: 'audio edit',
  description: 'Speak text or a replied message aloud as a WhatsApp voice note.',
  usage: 'say [lang] <text> (e.g. say en Hello everyone)',

  async execute({ sock, m, from, args, prefix }) {
    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
      quotedMsg?.conversation ||
      quotedMsg?.extendedTextMessage?.text ||
      quotedMsg?.imageMessage?.caption ||
      quotedMsg?.videoMessage?.caption ||
      '';

    let lang = 'en';
    let speakText = '';

    if (args.length > 0 && /^[a-z]{2}(-[a-z]{2})?$/i.test(args[0]) && (args.length > 1 || quotedText)) {
      lang = args[0].toLowerCase();
      speakText = args.slice(1).join(' ').trim() || quotedText.trim();
    } else {
      speakText = args.join(' ').trim() || quotedText.trim();
    }

    if (!speakText) {
      return sock.sendMessage(
        from,
        { text: `Provide text or reply to a message.\nUsage: ${prefix}say Hello from JOEL-XMD` },
        { quoted: m }
      );
    }

    const clipped = speakText.slice(0, 200);

    try {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(clipped)}&tl=${encodeURIComponent(lang)}&client=tw-ob`;
      const res = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0' },
        signal: AbortSignal.timeout(15000)
      });
      if (!res.ok) throw new Error(`Speech HTTP ${res.status}`);

      const buffer = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(
        from,
        {
          audio: buffer,
          mimetype: 'audio/mpeg',
          ptt: true
        },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Say failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
