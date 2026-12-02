const API_URL = 'https://joelxmd.vercel.app/api/images/random-pics?category=ppcouple';

export default {
  command: 'ppcouple',
  aliases: ['matchingpp'],
  category: 'random pic',
  description: 'Fetch a matching pair of couple profile pictures (male & female).',
  usage: 'ppcouple',

  async execute({ sock, m, from }) {
    try {
      const res = await fetch(API_URL, { headers: { 'User-Agent': 'JOEL-XMD/1.0' }, signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      if (!json?.male || !json?.female) throw new Error('Couple PP data unavailable.');

      const [maleRes, femaleRes] = await Promise.all([
        fetch(json.male, { signal: AbortSignal.timeout(15000) }),
        fetch(json.female, { signal: AbortSignal.timeout(15000) })
      ]);
      if (!maleRes.ok || !femaleRes.ok) throw new Error('Failed to download couple images.');

      const [maleBuf, femaleBuf] = await Promise.all([
        maleRes.arrayBuffer().then((b) => Buffer.from(b)),
        femaleRes.arrayBuffer().then((b) => Buffer.from(b))
      ]);

      await sock.sendMessage(from, { image: maleBuf, caption: '*Couple PP — Male*' }, { quoted: m });
      return sock.sendMessage(from, { image: femaleBuf, caption: '*Couple PP — Female*' }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(from, { text: `Couple PP failed: ${err?.message || 'Unknown error'}` }, { quoted: m });
    }
  }
};
