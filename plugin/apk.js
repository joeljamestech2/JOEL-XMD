const MAX_DIRECT_APK_BYTES = 80 * 1024 * 1024;

export default {
  command: 'apk',
  aliases: ['apkdl', 'getapkdl'],
  category: 'downloads',
  description: 'Search and download an Android APK file by app name.',
  usage: 'apk <app_name>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide an app name to download.\nUsage: ${prefix}apk WhatsApp` },
        { quoted: m }
      );
    }

    try {
      const apiUrl = `https://ws75.aptoide.com/api/7/apps/search?query=${encodeURIComponent(query)}&limit=1`;
      const res = await fetch(apiUrl, { signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`Aptoide HTTP ${res.status}`);

      const json = await res.json();
      const app = json?.datalist?.list?.[0];
      if (!app || !app.file?.path) {
        return sock.sendMessage(from, { text: `No APK found for "${query}".` }, { quoted: m });
      }

      const sizeBytes = Number(app.size || app.file?.filesize || 0);
      const sizeMb = (sizeBytes / (1024 * 1024)).toFixed(1);
      const info = [
        `*${app.name}*`,
        `Package: ${app.package || 'N/A'}`,
        `Version: ${app.file?.vername || 'N/A'}`,
        `Size: ${sizeMb} MB`
      ].join('\n');

      if (sizeBytes > MAX_DIRECT_APK_BYTES) {
        return sock.sendMessage(
          from,
          { text: `${info}\n\nFile exceeds 80 MB direct limit.\nDirect APK: ${app.file.path}` },
          { quoted: m, rawFont: true }
        );
      }

      await sock.sendMessage(from, { text: `Downloading *${app.name}* (${sizeMb} MB)...` }, { quoted: m });

      const apkRes = await fetch(app.file.path, { signal: AbortSignal.timeout(45000) });
      if (!apkRes.ok) throw new Error(`APK fetch HTTP ${apkRes.status}`);
      const buffer = Buffer.from(await apkRes.arrayBuffer());
      const safeName = `${(app.name || 'app').replace(/[^a-z0-9._-]+/gi, '_')}_${app.file?.vername || 'latest'}.apk`;

      return sock.sendMessage(
        from,
        {
          document: buffer,
          mimetype: 'application/vnd.android.package-archive',
          fileName: safeName,
          caption: info
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `APK download failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
