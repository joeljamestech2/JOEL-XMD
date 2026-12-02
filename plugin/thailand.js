const API_URL = 'https://joelxmd.vercel.app/api/images/tiktokpics?category=thailand';

export default {
  command: 'thailand',
  aliases: ['thailandpic'],
  category: 'tiktok pics',
  description: 'Fetch a random Thailand aesthetic photo.',
  usage: 'thailand',

  async execute({ sock, m, from }) {
    try {
      const res = await fetch(API_URL, {
        headers: { 'User-Agent': 'JOEL-XMD/1.0' },
        signal: AbortSignal.timeout(15000)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const ctype = res.headers.get('content-type') || '';
      let buffer;
      if (ctype.startsWith('image/')) {
        buffer = Buffer.from(await res.arrayBuffer());
      } else {
        const data = await res.json();
        const url = data?.url || data?.result?.url || data?.image;
        if (!url) throw new Error('No image URL returned.');
        const imgRes = await fetch(url, { signal: AbortSignal.timeout(15000) });
        if (!imgRes.ok) throw new Error(`Image HTTP ${imgRes.status}`);
        buffer = Buffer.from(await imgRes.arrayBuffer());
      }

      return sock.sendMessage(from, { image: buffer, caption: '*TikTok Pics: Thailand*' }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Failed to fetch image: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
