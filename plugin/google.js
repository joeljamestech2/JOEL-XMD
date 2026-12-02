export default {
  command: 'google',
  aliases: ['gsearch', 'websearch'],
  category: 'search',
  description: 'Search the web for instant answers, summaries, and topic links.',
  usage: 'google <query>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a search query.\nUsage: ${prefix}google TypeScript programming language` },
        { quoted: m }
      );
    }

    try {
      const [ddgRes, wikiRes] = await Promise.all([
        fetch(`https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`, {
          headers: { 'User-Agent': 'JOEL-XMD-Bot/1.0' },
          signal: AbortSignal.timeout(10000)
        }).catch(() => null),
        fetch(
          `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=5&format=json`,
          {
            headers: { 'User-Agent': 'JOEL-XMD-Bot/1.0' },
            signal: AbortSignal.timeout(10000)
          }
        ).catch(() => null)
      ]);

      const lines = [`*Web Search: ${query}*`, ''];

      if (ddgRes?.ok) {
        const ddg = await ddgRes.json();
        if (ddg?.AbstractText) {
          lines.push(`*${ddg.Heading || query}*`, ddg.AbstractText);
          if (ddg.AbstractURL) lines.push(ddg.AbstractURL);
          lines.push('');
        }
        const related = (ddg?.RelatedTopics || [])
          .filter((t) => t?.Text && t?.FirstURL)
          .slice(0, 4);
        if (related.length > 0) {
          lines.push('*Related Topics:*');
          related.forEach((item, idx) => {
            lines.push(`${idx + 1}. ${item.Text.slice(0, 140)}`, `   ${item.FirstURL}`);
          });
          lines.push('');
        }
      }

      if (wikiRes?.ok) {
        const wiki = await wikiRes.json();
        const titles = wiki?.[1] || [];
        const links = wiki?.[3] || [];
        if (titles.length > 0) {
          lines.push('*Reference Links:*');
          titles.forEach((title, idx) => {
            lines.push(`${idx + 1}. ${title} — ${links[idx] || ''}`);
          });
        }
      }

      if (lines.length <= 2) {
        return sock.sendMessage(from, { text: `No web results found for "${query}".` }, { quoted: m });
      }

      return sock.sendMessage(
        from,
        { text: lines.join('\n').trim() },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Web search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
