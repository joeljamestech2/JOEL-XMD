export default {
  command: 'advice',
  aliases: ['tip'],
  category: 'games+fun',
  description: 'Get a random piece of life advice.',
  usage: 'advice',

  async execute({ sock, m, from }) {
    try {
      const res = await fetch('https://api.adviceslip.com/advice', {
        headers: { Accept: 'application/json' }
      });
      if (!res.ok) throw new Error(`Advice HTTP ${res.status}`);

      const json = await res.json();
      const advice = json?.slip?.advice;
      if (!advice) throw new Error('No advice returned.');

      return sock.sendMessage(from, { text: `*Advice:*\n"${advice}"` }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Failed to fetch advice: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
