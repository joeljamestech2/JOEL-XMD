export default {
  command: 'npmstalk',
  aliases: ['npm', 'npminfo'],
  category: 'stalker tools',
  description: 'Inspect an npm package version, downloads, license, author, and links.',
  usage: 'npmstalk <package_name>',

  async execute({ sock, m, from, text, prefix }) {
    const pkgName = text.trim();
    if (!pkgName) {
      return sock.sendMessage(
        from,
        { text: `Provide an npm package name.\nUsage: ${prefix}npmstalk @whiskeysockets/baileys` },
        { quoted: m, rawFont: true }
      );
    }

    try {
      const [regRes, dlRes] = await Promise.all([
        fetch(`https://registry.npmjs.org/${encodeURIComponent(pkgName)}`),
        fetch(`https://api.npmjs.org/downloads/point/last-month/${encodeURIComponent(pkgName)}`).catch(() => null)
      ]);

      if (regRes.status === 404) {
        return sock.sendMessage(from, { text: `npm package "${pkgName}" not found.` }, { quoted: m });
      }
      if (!regRes.ok) throw new Error(`npm registry HTTP ${regRes.status}`);

      const reg = await regRes.json();
      const latestTag = reg['dist-tags']?.latest;
      const latestMeta = latestTag ? reg.versions?.[latestTag] : null;
      const versionsCount = Object.keys(reg.versions || {}).length;
      const depsCount = Object.keys(latestMeta?.dependencies || {}).length;

      let monthlyDownloads = 'N/A';
      if (dlRes?.ok) {
        const dlJson = await dlRes.json().catch(() => null);
        if (typeof dlJson?.downloads === 'number') {
          monthlyDownloads = dlJson.downloads.toLocaleString();
        }
      }

      const author =
        typeof reg.author === 'string'
          ? reg.author
          : reg.author?.name || reg.maintainers?.[0]?.name || 'Unknown';
      const updatedAt = reg.time?.modified ? reg.time.modified.split('T')[0] : 'N/A';
      const repoUrl =
        typeof reg.repository?.url === 'string'
          ? reg.repository.url.replace(/^git\+/, '').replace(/\.git$/, '')
          : '';

      const lines = [
        `*npm Package: ${reg.name}*`,
        `Latest Version: ${latestTag || 'N/A'}`,
        `Published Versions: ${versionsCount}`,
        `Monthly Downloads: ${monthlyDownloads}`,
        `License: ${reg.license || latestMeta?.license || 'N/A'}`,
        `Author: ${author}`,
        `Dependencies: ${depsCount}`,
        `Last Updated: ${updatedAt}`,
        `Description: ${reg.description || 'No description'}`,
        reg.homepage ? `Homepage: ${reg.homepage}` : '',
        repoUrl ? `Repo: ${repoUrl}` : '',
        `npm: https://www.npmjs.com/package/${reg.name}`
      ].filter(Boolean);

      return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `npm stalk failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
