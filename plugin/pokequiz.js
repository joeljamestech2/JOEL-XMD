const activeQuizzes = new Map();

function cap(s = '') {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function maskName(name) {
  return name
    .split('')
    .map((ch, i) => (i === 0 || ch === '-' ? ch : '_'))
    .join(' ');
}

export default {
  command: 'pokequiz',
  aliases: ['whosthatpokemon', 'wtp'],
  category: 'pokemon',
  description: 'Play Who\'s That Pokemon? trivia in chat with clues and guesses.',
  usage: 'pokequiz [guess | skip | hint]',

  async execute({ sock, m, from, text, prefix }) {
    const arg = text.trim().toLowerCase();
    const current = activeQuizzes.get(from);

    if (arg === 'skip' || arg === 'giveup') {
      if (!current) {
        return sock.sendMessage(
          from,
          { text: `No active quiz in this chat. Start one with ${prefix}pokequiz` },
          { quoted: m }
        );
      }
      activeQuizzes.delete(from);
      return sock.sendMessage(
        from,
        { image: { url: current.art }, caption: `Quiz skipped! The Pokemon was *${cap(current.name)}* (#${current.id}).` },
        { quoted: m, rawFont: true }
      );
    }

    if (arg === 'hint') {
      if (!current) {
        return sock.sendMessage(
          from,
          { text: `No active quiz in this chat. Start one with ${prefix}pokequiz` },
          { quoted: m }
        );
      }
      return sock.sendMessage(
        from,
        {
          text: [
            '*Pokemon Quiz Hint*',
            `Pattern: ${maskName(current.name)}`,
            `Type: ${current.types}`,
            `Pokedex ID: #${current.id}`
          ].join('\n')
        },
        { quoted: m, rawFont: true }
      );
    }

    if (arg && current) {
      const normalizedGuess = arg.replace(/\s+/g, '-');
      if (normalizedGuess === current.name) {
        activeQuizzes.delete(from);
        return sock.sendMessage(
          from,
          {
            image: { url: current.art },
            caption: `*Correct!* It's *${cap(current.name)}* (#${current.id})!`
          },
          { quoted: m, rawFont: true }
        );
      }
      return sock.sendMessage(
        from,
        { text: `Not quite! Try again with ${prefix}pokequiz <name>, ${prefix}pokequiz hint, or ${prefix}pokequiz skip.` },
        { quoted: m }
      );
    }

    if (current) {
      return sock.sendMessage(
        from,
        {
          text: [
            '*Quiz Already Active!*',
            `Hint: ${maskName(current.name)}`,
            `Type: ${current.types}`,
            `Guess with ${prefix}pokequiz <name>`
          ].join('\n')
        },
        { quoted: m, rawFont: true }
      );
    }

    try {
      const randomId = Math.floor(Math.random() * 493) + 1;
      const [monRes, spRes] = await Promise.all([
        fetch(`https://pokeapi.co/api/v2/pokemon/${randomId}`, { signal: AbortSignal.timeout(12000) }),
        fetch(`https://pokeapi.co/api/v2/pokemon-species/${randomId}`, { signal: AbortSignal.timeout(12000) })
      ]);

      if (!monRes.ok || !spRes.ok) throw new Error('Could not fetch quiz Pokemon.');
      const [mon, sp] = await Promise.all([monRes.json(), spRes.json()]);

      const types = (mon.types || []).map((t) => cap(t.type.name)).join(' / ');
      const genus = (sp.genera || []).find((g) => g.language?.name === 'en')?.genus || 'Pokemon';
      const flavor = ((sp.flavor_text_entries || []).find((f) => f.language?.name === 'en')?.flavor_text || '')
        .replace(/[\n\f\r]+/g, ' ')
        .replace(new RegExp(mon.name, 'gi'), '_____');

      const art = mon.sprites?.other?.['official-artwork']?.front_default || mon.sprites?.front_default;

      activeQuizzes.set(from, {
        id: mon.id,
        name: mon.name.toLowerCase(),
        types,
        art
      });

      const prompt = [
        `*Who's That Pokemon?*`,
        `Type: ${types}`,
        `Species: ${genus}`,
        `Letters: ${maskName(mon.name)}`,
        flavor ? `\nClue: _"${flavor}"_` : '',
        `\nReply using ${prefix}pokequiz <name> (or ${prefix}pokequiz skip)`
      ]
        .filter(Boolean)
        .join('\n');

      return sock.sendMessage(from, { text: prompt }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Pokemon quiz error: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
