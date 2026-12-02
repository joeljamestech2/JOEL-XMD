function stripHtml(text = '') {
  return text.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
}

export default {
  command: 'manga',
  aliases: ['mangasearch'],
  category: 'search',
  description: 'Search manga details, chapters, volumes, score, and cover art.',
  usage: 'manga <title>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a manga title.\nUsage: ${prefix}manga One Piece` },
        { quoted: m }
      );
    }

    try {
      const res = await fetch('https://graphql.anilist.co', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: `query ($search: String) {
            Media(search: $search, type: MANGA) {
              title { romaji english }
              format
              status
              chapters
              volumes
              averageScore
              genres
              siteUrl
              coverImage { large }
              description(asHtml: false)
            }
          }`,
          variables: { search: query }
        }),
        signal: AbortSignal.timeout(12000)
      });

      if (!res.ok) throw new Error(`AniList HTTP ${res.status}`);
      const json = await res.json();
      const media = json?.data?.Media;
      if (!media) {
        return sock.sendMessage(from, { text: `No manga found for "${query}".` }, { quoted: m });
      }

      const title = media.title?.english || media.title?.romaji || query;
      const caption = [
        `*${title}*`,
        `Format: ${media.format || 'N/A'} | Status: ${media.status || 'N/A'}`,
        `Chapters: ${media.chapters ?? 'Ongoing'} | Volumes: ${media.volumes ?? 'N/A'} | Score: ${media.averageScore ?? 'N/A'}%`,
        `Genres: ${(media.genres || []).join(', ') || 'N/A'}`,
        '',
        stripHtml(media.description || '').slice(0, 500),
        '',
        media.siteUrl || ''
      ]
        .filter((line, idx, arr) => line !== '' || (idx > 0 && arr[idx - 1] !== ''))
        .join('\n')
        .trim();

      if (media.coverImage?.large) {
        return sock.sendMessage(
          from,
          { image: { url: media.coverImage.large }, caption },
          { quoted: m, rawFont: true }
        );
      }
      return sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Manga search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
