function cleanBrackets(str = '') {
  return str.replace(/\[([^\]]+)\]/g, '$1').trim();
}

export default {
  command: 'urban',
  aliases: ['urbandict', 'ud'],
  category: 'search',
  description: 'Search Urban Dictionary slang definitions and examples.',
  usage: 'urban <term>',

  async execute({ sock, m, from, text, prefix }) {
    const term = text.trim();
    if (!term) {
      return sock.sendMessage(
        from,
        { text: `Provide a slang term to search.\nUsage: ${prefix}urban yeet` },
        { quoted: m }
      );
    }

    try {
      const res = await fetch(
        `https://api.urbandictionary.com/v0/define?term=${encodeURIComponent(term)}`,
        { signal: AbortSignal.timeout(10000) }
      );
      if (!res.ok) throw new Error(`Urban Dictionary HTTP ${res.status}`);

      const json = await res.json();
      const top = (json?.list || []).sort((a, b) => (b.thumbs_up || 0) - (a.thumbs_up || 0))[0];
      if (!top) {
        return sock.sendMessage(from, { text: `No Urban Dictionary results found for "${term}".` }, { quoted: m });
      }

      const output = [
        `*${top.word}*`,
        '',
        cleanBrackets(top.definition).slice(0, 1200),
        top.example ? `\n_Example:_\n${cleanBrackets(top.example).slice(0, 500)}` : '',
        `\nUpvotes: ${top.thumbs_up || 0} | Downvotes: ${top.thumbs_down || 0}`
      ]
        .filter(Boolean)
        .join('\n');

      return sock.sendMessage(from, { text: output }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Urban Dictionary search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
