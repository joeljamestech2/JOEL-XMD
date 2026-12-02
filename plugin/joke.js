export default {
  command: 'joke',
  aliases: ['jokes', 'funny'],
  category: 'games+fun',
  description: 'Get a random joke.',
  usage: 'joke',

  async execute({ sock, m, from }) {
    try {
      const res = await fetch('https://official-joke-api.appspot.com/random_joke');
      if (res.ok) {
        const data = await res.json();
        if (data?.setup && data?.punchline) {
          return sock.sendMessage(
            from,
            { text: `${data.setup}\n\n*${data.punchline}*` },
            { quoted: m }
          );
        }
      }

      const fallbackRes = await fetch('https://v2.jokeapi.dev/joke/Any?safe-mode');
      if (!fallbackRes.ok) throw new Error(`Joke API HTTP ${fallbackRes.status}`);
      const fb = await fallbackRes.json();

      const text = fb.type === 'twopart'
        ? `${fb.setup}\n\n*${fb.delivery}*`
        : fb.joke || 'Could not fetch a joke right now.';
      return sock.sendMessage(from, { text }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Failed to fetch joke: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
