export default {
  command: 'appsearch',
  aliases: ['findapp'],
  category: 'tools',
  description: 'Search mobile apps with ratings, developer info, and store links.',
  usage: 'appsearch <app_name>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide an app name to search.\nUsage: ${prefix}appsearch Spotify` },
        { quoted: m }
      );
    }

    try {
      const [aptoideRes, itunesRes] = await Promise.all([
        fetch(`https://ws75.aptoide.com/api/7/apps/search?query=${encodeURIComponent(query)}&limit=3`).catch(() => null),
        fetch(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=software&limit=3`).catch(() => null)
      ]);

      const lines = [`*App Search: ${query}*`, ''];

      if (aptoideRes?.ok) {
        const aJson = await aptoideRes.json();
        const androidApps = aJson?.datalist?.list || [];
        if (androidApps.length > 0) {
          lines.push('*Android (Aptoide)*');
          androidApps.forEach((app, i) => {
            const sizeMb = app.size ? `${(app.size / (1024 * 1024)).toFixed(1)} MB` : 'N/A';
            lines.push(
              `${i + 1}. ${app.name} (v${app.file?.vername || '?'}) - ${sizeMb}`,
              `   Play ID: ${app.package || 'N/A'}`
            );
          });
          lines.push('');
        }
      }

      if (itunesRes?.ok) {
        const iJson = await itunesRes.json();
        const iosApps = iJson?.results || [];
        if (iosApps.length > 0) {
          lines.push('*iOS (App Store)*');
          iosApps.forEach((app, i) => {
            const rating = app.averageUserRating ? `${app.averageUserRating.toFixed(1)}★` : 'Unrated';
            lines.push(
              `${i + 1}. ${app.trackName} by ${app.artistName} (${rating})`,
              `   ${app.trackViewUrl}`
            );
          });
        }
      }

      if (lines.length <= 2) {
        return sock.sendMessage(from, { text: `No apps found for "${query}".` }, { quoted: m });
      }

      return sock.sendMessage(from, { text: lines.join('\n').trim() }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `App search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
