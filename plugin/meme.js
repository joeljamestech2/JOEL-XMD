export default {
  command: 'meme',
  aliases: ['memes'],
  category: 'games+fun',
  description: 'Fetch a random safe-for-work meme image.',
  usage: 'meme',

  async execute({ sock, m, from }) {
    try {
      let meme = null;
      for (let attempt = 0; attempt < 3; attempt += 1) {
        const res = await fetch('https://meme-api.com/gimme');
        if (!res.ok) continue;
        const data = await res.json();
        if (data?.url && !data.nsfw && !data.spoiler) {
          meme = data;
          break;
        }
      }

      if (!meme) {
        return sock.sendMessage(from, { text: 'Could not fetch a meme right now. Try again!' }, { quoted: m });
      }

      const imgRes = await fetch(meme.url);
      if (!imgRes.ok) throw new Error(`Image fetch HTTP ${imgRes.status}`);
      const buffer = Buffer.from(await imgRes.arrayBuffer());

      const caption = `${meme.title || 'Meme'}\nr/${meme.subreddit || 'memes'}`;
      return sock.sendMessage(from, { image: buffer, caption }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Failed to fetch meme: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
