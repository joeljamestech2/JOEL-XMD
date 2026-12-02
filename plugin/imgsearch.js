async function searchOpenImages(query) {
  const results = [];

  try {
    const ovRes = await fetch(
      `https://api.openverse.org/v1/images/?q=${encodeURIComponent(query)}&page_size=8`,
      { signal: AbortSignal.timeout(12000) }
    );
    if (ovRes.ok) {
      const json = await ovRes.json();
      for (const item of json?.results || []) {
        if (item?.url && /^https?:\/\//.test(item.url)) {
          results.push({ url: item.url, title: item.title || query });
        }
      }
    }
  } catch {
    // Fallback to Wikimedia Commons
  }

  if (results.length < 2) {
    const wikiUrl =
      `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}` +
      `&gsrnamespace=6&gsrlimit=6&prop=imageinfo&iiprop=url&format=json`;
    const wRes = await fetch(wikiUrl, {
      headers: { 'User-Agent': 'JOEL-XMD-Bot/1.0' },
      signal: AbortSignal.timeout(12000)
    });
    if (wRes.ok) {
      const json = await wRes.json();
      for (const page of Object.values(json?.query?.pages || {})) {
        const u = page?.imageinfo?.[0]?.url;
        if (u && /\.(jpe?g|png|webp)$/i.test(u)) {
          results.push({ url: u, title: (page.title || query).replace(/^File:/, '') });
        }
      }
    }
  }

  return results;
}

export default {
  command: 'imgsearch',
  aliases: ['searchimg', 'pics'],
  category: 'search',
  description: 'Search the web for images by keyword and send top matches.',
  usage: 'imgsearch <query>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide an image search query.\nUsage: ${prefix}imgsearch mountain sunset` },
        { quoted: m }
      );
    }

    try {
      await sock.sendMessage(from, { text: `Searching images for "${query}"...` }, { quoted: m });
      const images = await searchOpenImages(query);
      if (images.length === 0) {
        return sock.sendMessage(from, { text: `No images found for "${query}".` }, { quoted: m });
      }

      let sent = 0;
      for (const item of images.slice(0, 6)) {
        if (sent >= 4) break;
        try {
          await sock.sendMessage(
            from,
            {
              image: { url: item.url },
              caption: sent === 0 ? `*Image Search:* ${query}\n${item.title}` : undefined
            },
            { quoted: m, rawFont: true }
          );
          sent += 1;
        } catch {
          // Skip broken remote image and continue
        }
      }

      if (sent === 0) throw new Error('Matching images could not be loaded.');
      return null;
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Image search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
