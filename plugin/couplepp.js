export default {
  command: 'couplepp',
  aliases: ['couple'],
  category: 'waifu',
  description: 'Fetch a matching pair of couple profile pictures (boy & girl).',
  usage: 'couplepp',

  async execute({ sock, m, from }) {
    try {
      const res = await fetch('https://joelxmd.vercel.app/api/images/random-pics?category=ppcouple');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);

      const json = await res.json();
      if (!json?.male || !json?.female) {
        throw new Error('Couple PP data unavailable.');
      }

      const [maleRes, femaleRes] = await Promise.all([
        fetch(json.male),
        fetch(json.female)
      ]);
      if (!maleRes.ok || !femaleRes.ok) throw new Error('Failed to download couple images.');

      const [maleBuf, femaleBuf] = await Promise.all([
        maleRes.arrayBuffer().then((b) => Buffer.from(b)),
        femaleRes.arrayBuffer().then((b) => Buffer.from(b))
      ]);

      await sock.sendMessage(from, { image: maleBuf, caption: '*Couple PP — Male*' }, { quoted: m });
      return sock.sendMessage(from, { image: femaleBuf, caption: '*Couple PP — Female*' }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Couple PP failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
