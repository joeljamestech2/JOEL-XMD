export default {
  command: 'movie',
  aliases: ['moviedl', 'moviedownload', 'cinemax'],
  category: 'download',
  description: 'Search movies/series and download direct MP4 video links from Cinemax API with rich cover images.',
  usage: 'movie <search query> | movie <subjectId>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        {
          text: `Provide a movie title or subjectId.\nUsage: ${prefix}movie Avatar\nOr: ${prefix}movie 8906247916759695608`
        },
        { quoted: m }
      );
    }

    try {
      // Check if query is a subjectId (numbers only)
      if (/^\d{10,}$/.test(query)) {
        await sock.sendMessage(from, { text: `Fetching movie download links for ID ${query}...` }, { quoted: m });
        const res = await fetch(`https://moviebox-pi-six.vercel.app/api/v1/movies/download?subjectId=${query}&season=0&episode=0`);
        if (!res.ok) throw new Error(`API HTTP ${res.status}`);
        const json = await res.json();
        const downloads = json?.data?.downloads || [];

        if (downloads.length === 0) {
          return sock.sendMessage(from, { text: `No download links found for subjectId ${query}.` }, { quoted: m });
        }

        const lines = [
          `🎬 *Cinemax Movie Downloads*`,
          `Subject ID: \`${query}\``,
          ``,
          ...downloads.map((d, i) => `${i + 1}. Quality: *${d.quality}* (${d.format})\n   Link: ${d.url}`)
        ];

        return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
      }

      // Otherwise search movies using exact API URL requested
      await sock.sendMessage(from, { text: `Searching movies for "${query}"...` }, { quoted: m });
      const searchUrl = `https://moviebox-pi-six.vercel.app/api/v1/movies/search?q=${encodeURIComponent(query)}&page=1&perPage=30&apikey=cx_1a51f9207960f0c83ffccfae142e70f49fe81a205d953d7e`;
      const searchRes = await fetch(searchUrl);
      if (!searchRes.ok) throw new Error(`Search API HTTP ${searchRes.status}`);
      const searchJson = await searchRes.json();
      const results = searchJson?.data || [];

      if (results.length === 0) {
        return sock.sendMessage(from, { text: `No movies found for "${query}".` }, { quoted: m });
      }

      // Send the first movie with cover thumbnail if available, or list
      const first = results[0];
      if (first.cover) {
        const caption = [
          `🎬 *${first.title}* (${first.year || 'N/A'})`,
          `⭐ Rating: ${first.rating || 'N/A'}`,
          `🎭 Genre: ${first.genre || 'N/A'}`,
          `📺 Type: ${first.isSeries ? 'Series' : 'Movie'}`,
          `🆔 Subject ID: \`${first.id}\``,
          ``,
          `📥 Download: \`${prefix}movie ${first.id}\``,
          ``,
          results.length > 1 ? `*Other Results (${results.length}):*` : '',
          ...results.slice(1, 10).map((r, idx) => `${idx + 2}. *${r.title}* (${r.year || 'N/A'}) - \`${prefix}movie ${r.id}\``)
        ]
          .filter(Boolean)
          .join('\n');

        return sock.sendMessage(
          from,
          {
            image: { url: first.cover },
            caption
          },
          { quoted: m }
        );
      }

      const lines = [
        `🎬 *Movie Search Results: "${query}"*`,
        ``,
        ...results.slice(0, 15).map((item, idx) =>
          `${idx + 1}. *${item.title}* (${item.year || 'N/A'})\n   Rating: ${item.rating || 'N/A'} | Genre: ${item.genre || 'N/A'}\n   ID: \`${item.id}\`\n   Download: \`${prefix}movie ${item.id}\``
        )
      ];

      return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Movie command failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
