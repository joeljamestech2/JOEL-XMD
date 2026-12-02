export default {
  command: 'dict',
  aliases: ['define', 'dictionary'],
  category: 'search',
  description: 'Look up English word definitions, phonetics, examples, and audio pronunciation.',
  usage: 'dict <word>',

  async execute({ sock, m, from, text, prefix }) {
    const word = text.trim().split(/\s+/)[0];
    if (!word) {
      return sock.sendMessage(
        from,
        { text: `Provide a word to define.\nUsage: ${prefix}dict ephemeral` },
        { quoted: m }
      );
    }

    try {
      const res = await fetch(
        `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`,
        { signal: AbortSignal.timeout(10000) }
      );
      if (!res.ok) {
        return sock.sendMessage(from, { text: `No dictionary definition found for "${word}".` }, { quoted: m });
      }

      const data = await res.json();
      const entry = data?.[0];
      if (!entry) {
        return sock.sendMessage(from, { text: `No dictionary entry found for "${word}".` }, { quoted: m });
      }

      const phonetic = entry.phonetic || entry.phonetics?.find((p) => p.text)?.text || '';
      const audio = entry.phonetics?.find((p) => p.audio)?.audio || '';
      const lines = [
        `*${entry.word}* ${phonetic}`,
        ''
      ];

      (entry.meanings || []).slice(0, 3).forEach((meaning) => {
        lines.push(`*${meaning.partOfSpeech}*`);
        (meaning.definitions || []).slice(0, 2).forEach((def, idx) => {
          lines.push(`${idx + 1}. ${def.definition}`);
          if (def.example) lines.push(`   _Example:_ "${def.example}"`);
        });
        lines.push('');
      });

      await sock.sendMessage(from, { text: lines.join('\n').trim() }, { quoted: m, rawFont: true });

      if (audio && /^https?:\/\//.test(audio)) {
        await sock.sendMessage(
          from,
          { audio: { url: audio }, mimetype: 'audio/mpeg', ptt: false },
          { quoted: m }
        ).catch(() => {});
      }
      return null;
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Dictionary lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
