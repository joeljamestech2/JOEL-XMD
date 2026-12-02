function decodeXml(str = '') {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

export default {
  command: 'news',
  aliases: ['headlines'],
  category: 'search',
  description: 'Search latest global news headlines by topic.',
  usage: 'news [topic]',

  async execute({ sock, m, from, text }) {
    const query = text.trim() || 'world technology';

    try {
      const rssUrl = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;
      const res = await fetch(rssUrl, {
        headers: { 'User-Agent': 'JOEL-XMD-Bot/1.0' },
        signal: AbortSignal.timeout(12000)
      });

      if (res.ok) {
        const xml = await res.text();
        const items = [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 6);
        if (items.length > 0) {
          const lines = [`*News Headlines: ${query}*`, ''];
          items.forEach((match, idx) => {
            const block = match[1];
            const title = decodeXml(block.match(/<title>([\s\S]*?)<\/title>/)?.[1] || 'Untitled');
            const link = decodeXml(block.match(/<link>([\s\S]*?)<\/link>/)?.[1] || '');
            const pub = decodeXml(block.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1] || '');
            lines.push(`${idx + 1}. *${title}*`);
            if (pub) lines.push(`   ${pub}`);
            if (link) lines.push(`   ${link}`);
          });
          return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
        }
      }

      const hnRes = await fetch(
        `https://hn.algolia.com/api/v1/search?query=${encodeURIComponent(query)}&hitsPerPage=5`,
        { signal: AbortSignal.timeout(10000) }
      );
      if (!hnRes.ok) throw new Error(`News HTTP ${hnRes.status}`);
      const hn = await hnRes.json();
      const hits = (hn?.hits || []).filter((h) => h.title);
      if (hits.length === 0) {
        return sock.sendMessage(from, { text: `No news found for "${query}".` }, { quoted: m });
      }

      const lines = [`*Tech News: ${query}*`, ''];
      hits.forEach((h, idx) => {
        lines.push(`${idx + 1}. *${h.title}*`, `   ${h.url || `https://news.ycombinator.com/item?id=${h.objectID}`}`);
      });
      return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `News search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
