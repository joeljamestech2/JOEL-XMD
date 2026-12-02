export default {
  command: 'playstore',
  aliases: ['ps', 'gplay'],
  category: 'tools',
  description: 'Search Google Play Store apps and return direct Play Store links.',
  usage: 'playstore <app_name>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide an app name to search on Play Store.\nUsage: ${prefix}playstore Telegram` },
        { quoted: m }
      );
    }

    try {
      const psUrl = `https://play.google.com/store/search?q=${encodeURIComponent(query)}&c=apps&hl=en&gl=US`;
      const psRes = await fetch(psUrl, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });

      const foundIds = new Set();
      if (psRes.ok) {
        const html = await psRes.text();
        const matches = html.matchAll(/\/store\/apps\/details\?id=([a-zA-Z0-9._]+)/g);
        for (const match of matches) {
          if (match[1]) foundIds.add(match[1]);
          if (foundIds.size >= 5) break;
        }
      }

      const aptoideRes = await fetch(
        `https://ws75.aptoide.com/api/7/apps/search?query=${encodeURIComponent(query)}&limit=5`
      ).catch(() => null);
      const aptoideJson = aptoideRes?.ok ? await aptoideRes.json() : null;
      const aptoideApps = aptoideJson?.datalist?.list || [];

      const byPackage = new Map();
      for (const app of aptoideApps) {
        if (app.package) byPackage.set(app.package, app);
      }

      const lines = [`*Google Play Store: ${query}*`, ''];

      if (foundIds.size > 0) {
        let idx = 1;
        for (const pkg of foundIds) {
          const meta = byPackage.get(pkg);
          const title = meta?.name || pkg;
          const ver = meta?.file?.vername ? ` (v${meta.file.vername})` : '';
          lines.push(
            `${idx}. *${title}*${ver}`,
            `   Package: ${pkg}`,
            `   https://play.google.com/store/apps/details?id=${pkg}`
          );
          idx += 1;
        }
      } else if (aptoideApps.length > 0) {
        aptoideApps.forEach((app, i) => {
          lines.push(
            `${i + 1}. *${app.name}*`,
            `   Package: ${app.package}`,
            `   https://play.google.com/store/apps/details?id=${app.package}`
          );
        });
      } else {
        return sock.sendMessage(
          from,
          { text: `No Play Store apps found for "${query}".` },
          { quoted: m }
        );
      }

      return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Play Store search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
