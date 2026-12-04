export default {
  command: 'audiosticker',
  aliases: ['tovn', 'audio2sticker', 'audiotosticker'],
  category: 'tools',
  description: 'Convert an audio message or replied audio/voice note into an audio sticker (voice note).',
  usage: 'audiosticker (reply to an audio or voice note)',

  async execute({ sock, m, from, prefix }) {
    const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const audioMessage =
      quoted?.audioMessage ||
      m.message?.audioMessage;

    if (!audioMessage) {
      return sock.sendMessage(
        from,
        { text: `Reply to an audio message or voice note with *${prefix}audiosticker*` },
        { quoted: m }
      );
    }

    try {
      await sock.sendMessage(from, { text: 'Converting audio sticker...' }, { quoted: m });

      // Download audio stream using downloadMediaMessage or fetch direct url if available
      const { downloadContentFromMessage } = await import('@whiskeysockets/baileys');
      const stream = await downloadContentFromMessage(audioMessage, 'audio');
      let buffer = Buffer.from([]);
      for await (const chunk of stream) {
        buffer = Buffer.concat([buffer, chunk]);
      }

      if (!buffer || buffer.length === 0) {
        throw new Error('Failed to download audio content.');
      }

      return sock.sendMessage(
        from,
        {
          audio: buffer,
          mimetype: 'audio/mp4',
          ptt: true
        },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Audio sticker conversion failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
