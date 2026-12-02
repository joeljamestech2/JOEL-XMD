export default {
  command: 'ss',
  aliases: ['ssweb', 'screenshot'],
  category: 'tools',
  description: 'Capture a live screenshot of any website URL.',
  usage: 'ss <https://example.com>',

  async execute({ sock, m, from, args, prefix }) {
    let rawUrl = (args[0] || '').trim();
    if (!rawUrl) {
      return sock.sendMessage(
        from,
        { text: `Provide a website URL.\nUsage: ${prefix}ss https://github.com` },
        { quoted: m, rawFont: true }
      );
    }

    if (!/^https?:\/\//i.test(rawUrl)) {
      rawUrl = `https://${rawUrl}`;
    }

    let parsed;
    try {
      parsed = new URL(rawUrl);
      if (!['http:', 'https:'].includes(parsed.protocol)) {
        throw new Error('Unsupported protocol');
      }
    } catch {
      return sock.sendMessage(from, { text: 'Invalid URL provided.' }, { quoted: m });
    }

    try {
      const shotUrl = `https://image.thum.io/get/width/1280/crop/800/noanimate/${parsed.href}`;
      const res = await fetch(shotUrl);
      if (!res.ok) throw new Error(`Screenshot HTTP ${res.status}`);

      const buffer = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(
        from,
        {
          image: buffer,
          caption: `Screenshot: ${parsed.href}`
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Screenshot failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
