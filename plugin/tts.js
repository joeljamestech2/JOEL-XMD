export default {
  command: 'tts',
  aliases: ['speaktext'],
  category: 'tools',
  description: 'Convert text or a replied message into a voice note.',
  usage: 'tts [lang] <text> (e.g. tts en Hello everyone)',

  async execute({ sock, m, from, args, prefix }) {
    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
      quotedMsg?.conversation ||
      quotedMsg?.extendedTextMessage?.text ||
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
        { text: `Provide text or reply to a message.\nUsage: ${prefix}tts Hello from JOEL-XMD` },
        { quoted: m }
      );
    }

    const clipped = speakText.slice(0, 200);

    try {
      const url = `https://translate.google.com/translate_tts?ie=UTF-8&q=${encodeURIComponent(clipped)}&tl=${encodeURIComponent(lang)}&client=tw-ob`;
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0'
        }
      });
      if (!res.ok) throw new Error(`TTS HTTP ${res.status}`);

      const arrayBuffer = await res.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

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
        { text: `TTS failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
