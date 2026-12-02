function cap(s = '') {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default {
  command: 'randompoke',
  aliases: ['rpoke', 'wildpoke'],
  category: 'pokemon',
  description: 'Encounter a random wild Pokemon (with rare shiny odds) and view its stats.',
  usage: 'randompoke',

  async execute({ sock, m, from }) {
    const randomId = Math.floor(Math.random() * 1025) + 1;
    const isShiny = Math.random() < 0.08;

    try {
      const res = await fetch(`https://pokeapi.co/api/v2/pokemon/${randomId}`, {
        signal: AbortSignal.timeout(12000)
      });
      if (!res.ok) throw new Error(`PokeAPI HTTP ${res.status}`);

      const p = await res.json();
      const types = (p.types || []).map((t) => cap(t.type.name)).join(' / ');
      const bst = (p.stats || []).reduce((sum, s) => sum + (s.base_stat || 0), 0);
      const art = isShiny
        ? p.sprites?.other?.['official-artwork']?.front_shiny || p.sprites?.front_shiny
        : p.sprites?.other?.['official-artwork']?.front_default || p.sprites?.front_default;

      const caption = [
        isShiny ? `*A Wild SHINY ${cap(p.name)} Appeared!*` : `*A Wild ${cap(p.name)} Appeared!*`,
        `Pokedex ID: #${p.id}`,
        `Type: ${types}`,
        `Base Stat Total: ${bst}`
      ].join('\n');

      if (art) {
        return sock.sendMessage(from, { image: { url: art }, caption }, { quoted: m, rawFont: true });
      }
      return sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Wild encounter failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
