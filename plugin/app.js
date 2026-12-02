const MAX_DIRECT_APK_BYTES = 80 * 1024 * 1024;

export default {
  command: 'app',
  aliases: ['getapk'],
  category: 'tools',
  description: 'Download an Android APK package by name.',
  usage: 'app <app_name>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide an app name.\nUsage: ${prefix}app WhatsApp` },
        { quoted: m }
      );
    }

    try {
      const apiUrl = `https://ws75.aptoide.com/api/7/apps/search?query=${encodeURIComponent(query)}&limit=1`;
      const res = await fetch(apiUrl);
      if (!res.ok) throw new Error(`Aptoide HTTP ${res.status}`);

      const json = await res.json();
      const app = json?.datalist?.list?.[0];
      if (!app || !app.file?.path) {
        return sock.sendMessage(from, { text: `No downloadable APK found for "${query}".` }, { quoted: m });
      }

      const sizeMb = ((app.size || 0) / (1024 * 1024)).toFixed(1);
      const infoText = [
        `*${app.name}*`,
        `Package: ${app.package}`,
        `Version: ${app.file?.vername || 'N/A'}`,
        `Size: ${sizeMb} MB`
      ].join('\n');

      if ((app.size || 0) > MAX_DIRECT_APK_BYTES) {
        return sock.sendMessage(
          from,
          {
            text: `${infoText}\n\nFile exceeds 80 MB direct send limit.\nDownload URL: ${app.file.path}`
          },
          { quoted: m, rawFont: true }
        );
      }

      await sock.sendMessage(from, { text: `Downloading *${app.name}* (${sizeMb} MB)...` }, { quoted: m });

      const apkRes = await fetch(app.file.path);
      if (!apkRes.ok) throw new Error(`APK fetch HTTP ${apkRes.status}`);
      const buffer = Buffer.from(await apkRes.arrayBuffer());

      const safeFile = `${app.name.replace(/[^a-z0-9._-]+/gi, '_')}_${app.file?.vername || 'latest'}.apk`;
      return sock.sendMessage(
        from,
        {
          document: buffer,
          mimetype: 'application/vnd.android.package-archive',
          fileName: safeFile,
          caption: infoText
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
