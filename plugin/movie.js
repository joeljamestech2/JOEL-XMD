export default {
  command: 'movie',
  aliases: ['moviedl', 'moviedownload', 'cinemax'],
  category: 'download',
  description: 'Search movies, send info with cover thumbnail, then send the downloadable video link or file.',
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

    const apiKey = 'cx_1a51f9207960f0c83ffccfae142e70f49fe81a205d953d7e';

    try {
      let movieData = null;
      let subjectId = query;

      // Check if query is NOT a subjectId (so we search first)
      if (!/^\d{10,}$/.test(query)) {
        await sock.sendMessage(from, { text: `Searching movies for "${query}"...` }, { quoted: m });
        const searchUrl = `https://moviebox-pi-six.vercel.app/api/v1/movies/search?q=${encodeURIComponent(query)}&page=1&perPage=10&apikey=${apiKey}`;
        const searchRes = await fetch(searchUrl);
        if (!searchRes.ok) throw new Error(`Search API HTTP ${searchRes.status}`);
        const searchJson = await searchRes.json();
        const results = searchJson?.data || [];

        if (results.length === 0) {
          return sock.sendMessage(from, { text: `No movies found for "${query}".` }, { quoted: m });
        }

        movieData = results[0];
        subjectId = movieData.id;
      }

      // Fetch download links using the requested download endpoint format with apikey
      await sock.sendMessage(from, { text: `Fetching download links for subjectId ${subjectId}...` }, { quoted: m });
      const downloadUrl = `https://moviebox-pi-six.vercel.app/api/v1/movies/download?subjectId=${subjectId}&season=0&episode=0&apikey=${apiKey}`;
      const downloadRes = await fetch(downloadUrl);
      if (!downloadRes.ok) throw new Error(`Download API HTTP ${downloadRes.status}`);
      const downloadJson = await downloadRes.json();
      const downloads = downloadJson?.data?.downloads || [];

      if (downloads.length === 0) {
        return sock.sendMessage(from, { text: `No video download links available for this movie.` }, { quoted: m });
      }

      const bestDownload = downloads.find((d) => d.quality === '480p') || downloads.find((d) => d.quality === '360p') || downloads[0];

      // 1. Send movie info with cover thumbnail first
      const title = movieData?.title || `Movie ID: ${subjectId}`;
      const year = movieData?.year || 'N/A';
      const rating = movieData?.rating || 'N/A';
      const genre = movieData?.genre || 'N/A';
      const coverUrl = movieData?.cover;

      const caption = [
        `🎬 *${title}* (${year})`,
        `⭐ Rating: ${rating}`,
        `🎭 Genre: ${genre}`,
        `🆔 Subject ID: \`${subjectId}\``,
        ``,
        `📥 *Download Links (${bestDownload.quality}):*`,
        `🔗 ${bestDownload.url}`
      ].join('\n');

      if (coverUrl) {
        await sock.sendMessage(
          from,
          {
            image: { url: coverUrl },
            caption
          },
          { quoted: m, rawFont: true }
        );
      } else {
        await sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
      }

      // 2. Try sending video buffer, fallback to sending direct stream URL if WhatsApp media server blocks direct CDN streaming
      try {
        await sock.sendMessage(
          from,
          {
            video: { url: bestDownload.url },
            caption: `🎥 *${title}* (${bestDownload.quality})`
          },
          { quoted: m }
        );
      } catch {
        await sock.sendMessage(
          from,
          { text: `Direct video upload skipped due to CDN restrictions. Use the direct link above to download.` },
          { quoted: m }
        );
      }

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
