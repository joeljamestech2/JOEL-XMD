export default {
  command: 'bible',
  aliases: ['verse', 'scripture'],
  category: 'religion',
  description: 'Fetch a Bible verse or chapter passage (or a random verse).',
  usage: 'bible <book chapter:verse | random>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    const endpoint =
      !query || query.toLowerCase() === 'random'
        ? 'https://bible-api.com/?random=verse'
        : `https://bible-api.com/${encodeURIComponent(query)}`;

    try {
      const res = await fetch(endpoint);
      if (!res.ok) {
        return sock.sendMessage(
          from,
          { text: `Could not find passage "${query}".\nExample: ${prefix}bible John 3:16` },
          { quoted: m }
        );
      }

      const data = await res.json();
      if (!data?.text) {
        return sock.sendMessage(
          from,
          { text: `No verse returned for "${query}".` },
          { quoted: m }
        );
      }

      const versesText = Array.isArray(data.verses)
        ? data.verses.map((v) => `[${v.verse}] ${v.text.trim()}`).join('\n')
        : data.text.trim();

      const out = [
        `*${data.reference}* (${data.translation_id || 'WEB'})`,
        '',
        versesText.slice(0, 3500)
      ].join('\n');

      return sock.sendMessage(from, { text: out }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Bible lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
