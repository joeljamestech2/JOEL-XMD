export default {
  command: 'quote',
  aliases: ['quotes', 'inspire'],
  category: 'games+fun',
  description: 'Fetch an inspirational quote.',
  usage: 'quote',

  async execute({ sock, m, from }) {
    try {
      const res = await fetch('https://zenquotes.io/api/random');
      if (res.ok) {
        const data = await res.json();
        const item = Array.isArray(data) ? data[0] : null;
        if (item?.q) {
          return sock.sendMessage(
            from,
            { text: `"${item.q}"\n\n— *${item.a || 'Unknown'}*` },
            { quoted: m }
          );
        }
      }

      const fallback = await fetch('https://dummyjson.com/quotes/random');
      if (!fallback.ok) throw new Error(`Quote HTTP ${fallback.status}`);
      const fb = await fallback.json();
      return sock.sendMessage(
        from,
        { text: `"${fb.quote}"\n\n— *${fb.author || 'Unknown'}*` },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Failed to fetch quote: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
