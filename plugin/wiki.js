export default {
  command: 'wiki',
  aliases: ['wikipedia'],
  category: 'search',
  description: 'Search Wikipedia articles and return an illustrated summary.',
  usage: 'wiki <topic>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a Wikipedia topic.\nUsage: ${prefix}wiki Albert Einstein` },
        { quoted: m }
      );
    }

    try {
      const searchRes = await fetch(
        `https://en.wikipedia.org/w/api.php?action=opensearch&search=${encodeURIComponent(query)}&limit=1&format=json`,
        { headers: { 'User-Agent': 'JOEL-XMD-Bot/1.0' }, signal: AbortSignal.timeout(10000) }
      );
      if (!searchRes.ok) throw new Error(`Wikipedia search HTTP ${searchRes.status}`);
      const searchData = await searchRes.json();
      const matchedTitle = searchData?.[1]?.[0] || query;

      const summaryRes = await fetch(
        `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(matchedTitle)}`,
        { headers: { 'User-Agent': 'JOEL-XMD-Bot/1.0' }, signal: AbortSignal.timeout(10000) }
      );
      if (!summaryRes.ok) {
        return sock.sendMessage(from, { text: `No Wikipedia article found for "${query}".` }, { quoted: m });
      }

      const data = await summaryRes.json();
      const caption = [
        `*${data.title || matchedTitle}*`,
        data.description ? `_${data.description}_` : '',
        '',
        data.extract || 'No summary available.',
        '',
        data.content_urls?.desktop?.page || ''
      ]
        .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
        .join('\n')
        .trim();

      const thumb = data.originalimage?.source || data.thumbnail?.source;
      if (thumb) {
        return sock.sendMessage(from, { image: { url: thumb }, caption }, { quoted: m, rawFont: true });
      }
      return sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Wikipedia lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
