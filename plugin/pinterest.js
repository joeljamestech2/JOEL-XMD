async function searchPins(query) {
  const results = [];

  try {
    const pinRes = await fetch(
      `https://www.pinterest.com/search/pins/?q=${encodeURIComponent(query)}`,
      {
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
        signal: AbortSignal.timeout(10000)
      }
    );
    if (pinRes.ok) {
      const html = await pinRes.text();
      const matches = html.match(/https:\/\/i\.pinimg\.com\/(?:originals|736x|564x)\/[^"'\\\s<>]+\.(?:jpe?g|png|webp)/gi) || [];
      for (const u of matches) results.push(u);
    }
  } catch {
    // Fallback to Openverse aesthetic photos
  }

  if (results.length < 3) {
    const ovRes = await fetch(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=6`,
      { signal: AbortSignal.timeout(10000) }
    ).catch(() => null);
    if (ovRes?.ok) {
      const json = await ovRes.json();
      for (const item of json?.results || []) {
        if (item?.url && /^https?:\/\//.test(item.url)) results.push(item.url);
      }
    }
  }

  return [...new Set(results)];
}

export default {
  command: 'pinterest',
  aliases: ['pinsearch', 'pin'],
  category: 'search',
  description: 'Search aesthetic pins and photos by keyword.',
  usage: 'pinterest <query>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a search term.\nUsage: ${prefix}pinterest cyberpunk neon wallpaper` },
        { quoted: m }
      );
    }

    try {
      await sock.sendMessage(from, { text: `Searching pins for "${query}"...` }, { quoted: m });
      const urls = await searchPins(query);
      if (urls.length === 0) {
        return sock.sendMessage(from, { text: `No pins found for "${query}".` }, { quoted: m });
      }

      let sent = 0;
      for (const url of urls.slice(0, 6)) {
        if (sent >= 4) break;
        try {
          await sock.sendMessage(
            from,
            { image: { url }, caption: sent === 0 ? `*Pin Search:* ${query}` : undefined },
            { quoted: m, rawFont: true }
          );
          sent += 1;
        } catch {
          // Skip unreachable image
        }
      }

      if (sent === 0) throw new Error('Matching pin images could not be fetched.');
      return null;
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Pin search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
