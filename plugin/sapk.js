function formatSize(bytes) {
  if (!bytes) return 'Unknown';
  const mb = bytes / (1024 * 1024);
  return `${mb.toFixed(1)} MB`;
}

export default {
  command: 'sapk',
  aliases: ['searchapk', 'apksearch'],
  category: 'tools',
  description: 'Search Android APK packages and view versions, sizes, and links.',
  usage: 'sapk <app_name>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide an app name to search.\nUsage: ${prefix}sapk WhatsApp` },
        { quoted: m }
      );
    }

    try {
      const apiUrl = `https://ws75.aptoide.com/api/7/apps/search?query=${encodeURIComponent(query)}&limit=5`;
      const res = await fetch(apiUrl);
      if (!res.ok) throw new Error(`Aptoide HTTP ${res.status}`);

      const json = await res.json();
      const apps = json?.datalist?.list || [];

      if (apps.length === 0) {
        return sock.sendMessage(from, { text: `No APKs found for "${query}".` }, { quoted: m });
      }

      const lines = [`*APK Search Results: ${query}*`, ''];
      apps.forEach((app, idx) => {
        lines.push(
          `${idx + 1}. *${app.name}*`,
          `   Package: ${app.package || 'N/A'}`,
          `   Version: ${app.file?.vername || 'N/A'} | Size: ${formatSize(app.size)}`,
          `   Downloads: ${Number(app.stats?.downloads || 0).toLocaleString()}`,
          app.file?.path ? `   APK: ${app.file.path}` : ''
        );
      });

      return sock.sendMessage(
        from,
        { text: lines.filter(Boolean).join('\n') },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `APK search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
