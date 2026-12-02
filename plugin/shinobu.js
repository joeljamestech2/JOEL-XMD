export default {
  command: 'shinobu',
  aliases: ['shinobukochou'],
  category: 'waifu',
  description: 'Fetch an SFW Shinobu Kochou image.',
  usage: 'shinobu',

  async execute({ sock, m, from }) {
    try {
      let imageUrl = '';

      const wpRes = await fetch('https://api.waifu.pics/sfw/shinobu').catch(() => null);
      if (wpRes?.ok) {
        const wpJson = await wpRes.json().catch(() => null);
        imageUrl = wpJson?.url || '';
      }

      if (!imageUrl) {
        const sbRes = await fetch(
          'https://safebooru.org/index.php?page=dapi&s=post&q=index&json=1&tags=kochou_shinobu+rating:general&limit=25',
          { headers: { 'User-Agent': 'JOEL-XMD/1.0' } }
        );
        if (!sbRes.ok) throw new Error(`HTTP ${sbRes.status}`);
        const posts = await sbRes.json();
        const valid = (Array.isArray(posts) ? posts : []).filter((p) => p.sample_url || p.file_url);
        if (valid.length === 0) throw new Error('No images found.');
        const pick = valid[Math.floor(Math.random() * valid.length)];
        imageUrl = pick.sample_url || pick.file_url;
      }

      const imgRes = await fetch(imageUrl);
      if (!imgRes.ok) throw new Error(`Image HTTP ${imgRes.status}`);
      const buffer = Buffer.from(await imgRes.arrayBuffer());

      return sock.sendMessage(from, { image: buffer, caption: '*Shinobu Kochou*' }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Shinobu fetch failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
