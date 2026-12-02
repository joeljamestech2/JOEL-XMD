function stripHtml(html = '') {
  return html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

export default {
  command: 'movie',
  aliases: ['film', 'imdb'],
  category: 'downloads',
  description: 'Search movies and TV series info, cast, ratings, and posters.',
  usage: 'movie <title>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a movie or series title.\nUsage: ${prefix}movie Inception` },
        { quoted: m }
      );
    }

    try {
      const imdbRes = await fetch(
        `https://v3.sg.media-imdb.com/suggestion/x/${encodeURIComponent(query)}.json`,
        { signal: AbortSignal.timeout(10000) }
      ).catch(() => null);

      if (imdbRes?.ok) {
        const json = await imdbRes.json();
        const items = (json?.d || []).filter((item) => item?.id && (item?.qid || item?.q));
        if (items.length > 0) {
          const top = items[0];
          const others = items
            .slice(1, 4)
            .map((x, idx) => `${idx + 2}. ${x.l} (${x.y || 'N/A'}) — https://www.imdb.com/title/${x.id}/`)
            .join('\n');

          const caption = [
            `*${top.l}*`,
            top.y ? `Year: ${top.y}` : '',
            top.q ? `Type: ${top.q}` : '',
            top.s ? `Cast: ${top.s}` : '',
            `IMDb: https://www.imdb.com/title/${top.id}/`,
            others ? `\n*Related Results:*\n${others}` : ''
          ]
            .filter(Boolean)
            .join('\n');

          if (top.i?.imageUrl) {
            return sock.sendMessage(
              from,
              { image: { url: top.i.imageUrl }, caption },
              { quoted: m, rawFont: true }
            );
          }
          return sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
        }
      }

      const tvRes = await fetch(`https://api.tvmaze.com/search/shows?q=${encodeURIComponent(query)}`, {
        signal: AbortSignal.timeout(10000)
      });
      if (!tvRes.ok) throw new Error(`Movie lookup HTTP ${tvRes.status}`);
      const shows = await tvRes.json();
      const show = shows?.[0]?.show;
      if (!show) {
        return sock.sendMessage(from, { text: `No movie or series found for "${query}".` }, { quoted: m });
      }

      const summary = stripHtml(show.summary || '').slice(0, 400);
      const caption = [
        `*${show.name}*`,
        `Premiered: ${show.premiered || 'N/A'}`,
        `Rating: ${show.rating?.average || 'N/A'}/10`,
        `Genres: ${(show.genres || []).join(', ') || 'N/A'}`,
        summary ? `\n${summary}` : '',
        show.url ? `\nInfo: ${show.url}` : ''
      ]
        .filter(Boolean)
        .join('\n');

      const poster = show.image?.original || show.image?.medium;
      if (poster) {
        return sock.sendMessage(from, { image: { url: poster }, caption }, { quoted: m, rawFont: true });
      }
      return sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Movie lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
