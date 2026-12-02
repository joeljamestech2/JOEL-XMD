const API_URL = 'https://joelxmd.vercel.app/api/images/random-pics?category=doggo';

export default {
  command: 'dogo',
  aliases: ['doggo', 'dog', 'puppy'],
  category: 'random pic',
  description: 'Fetch a random dog picture.',
  usage: 'dogo',

  async execute({ sock, m, from }) {
    try {
      const res = await fetch(API_URL, { headers: { 'User-Agent': 'JOEL-XMD/1.0' }, signal: AbortSignal.timeout(15000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buffer = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(from, { image: buffer, caption: '*Random Pic: Doggo*' }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(from, { text: `Failed to fetch image: ${err?.message || 'Unknown error'}` }, { quoted: m });
    }
  }
};
