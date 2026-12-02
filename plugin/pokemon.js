function cap(s = '') {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default {
  command: 'pokemon',
  aliases: ['poke', 'pkmn'],
  category: 'pokemon',
  description: 'Look up any Pokemon stats, types, abilities, height, weight, and artwork.',
  usage: 'pokemon <name or id>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim().toLowerCase().replace(/\s+/g, '-');
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a Pokemon name or ID.\nUsage: ${prefix}pokemon pikachu` },
        { quoted: m }
      );
    }

    try {
      const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(query)}`, {
        signal: AbortSignal.timeout(12000)
      });
      if (!res.ok) {
        return sock.sendMessage(from, { text: `Pokemon "${text.trim()}" not found.` }, { quoted: m });
      }

      const p = await res.json();
      const types = (p.types || []).map((t) => cap(t.type.name)).join(' / ');
      const abilities = (p.abilities || [])
        .map((a) => `${cap(a.ability.name.replace(/-/g, ' '))}${a.is_hidden ? ' (Hidden)' : ''}`)
        .join(', ');
      const stats = (p.stats || [])
        .map((s) => `${cap(s.stat.name.replace(/-/g, ' '))}: ${s.base_stat}`)
        .join('\n');
      const totalBst = (p.stats || []).reduce((acc, s) => acc + (s.base_stat || 0), 0);

      const caption = [
        `*#${p.id} ${cap(p.name)}*`,
        `Type: ${types}`,
        `Height: ${(p.height / 10).toFixed(1)} m | Weight: ${(p.weight / 10).toFixed(1)} kg`,
        `Base XP: ${p.base_experience ?? 'N/A'} | BST: ${totalBst}`,
        `Abilities: ${abilities}`,
        '',
        '*Base Stats:*',
        stats
      ].join('\n');

      const art =
        p.sprites?.other?.['official-artwork']?.front_default ||
        p.sprites?.other?.home?.front_default ||
        p.sprites?.front_default;

      if (art) {
        return sock.sendMessage(from, { image: { url: art }, caption }, { quoted: m, rawFont: true });
      }
      return sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Pokemon lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
