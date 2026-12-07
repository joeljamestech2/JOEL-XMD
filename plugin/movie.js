export default {
  command: 'movie',
  aliases: ['moviedl', 'moviedownload', 'cinemax'],
  category: 'download',
  description: 'Search movies/series and automatically download & send the first result video from Cinemax API.',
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
      let subjectId = query;

      // Check if query is NOT a subjectId (so we search first)
      if (!/^\d{10,}$/.test(query)) {
        await sock.sendMessage(from, { text: `Searching movies for "${query}"...` }, { quoted: m });
        const searchUrl = `https://moviebox-pi-six.vercel.app/api/v1/movies/search?q=${encodeURIComponent(query)}&page=1&perPage=10&apikey=cx_1a51f9207960f0c83ffccfae142e70f49fe81a205d953d7e`;
        const searchRes = await fetch(searchUrl);
        if (!searchRes.ok) throw new Error(`Search API HTTP ${searchRes.status}`);
        const searchJson = await searchRes.json();
        const results = searchJson?.data || [];

        if (results.length === 0) {
          return sock.sendMessage(from, { text: `No movies found for "${query}".` }, { quoted: m });
        }

        subjectId = results[0].id;
        await sock.sendMessage(
          from,
          {
            text: `Found: *${results[0].title}* (${results[0].year || 'N/A'})\nDownloading video...`
          },
          { quoted: m }
        );
      } else {
        await sock.sendMessage(from, { text: `Fetching movie download links for ID ${subjectId}...` }, { quoted: m });
      }

      // Fetch download links
      const downloadRes = await fetch(`https://moviebox-pi-six.vercel.app/api/v1/movies/download?subjectId=${subjectId}&season=0&episode=0`);
      if (!downloadRes.ok) throw new Error(`Download API HTTP ${downloadRes.status}`);
      const downloadJson = await downloadRes.json();
      const downloads = downloadJson?.data?.downloads || [];

      if (downloads.length === 0) {
        return sock.sendMessage(from, { text: `No video download links available for this movie.` }, { quoted: m });
      }

      // Pick highest quality (or first available)
      const bestDownload = downloads.find((d) => d.quality === '480p') || downloads.find((d) => d.quality === '360p') || downloads[0];

      await sock.sendMessage(
        from,
        {
          video: { url: bestDownload.url },
          caption: `🎬 *Cinemax Movie Download*\nQuality: ${bestDownload.quality}`
        },
        { quoted: m }
      );

      return undefined;
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Movie command failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
