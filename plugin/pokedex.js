function cap(s = '') {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

function flattenEvolution(chain, list = []) {
  if (!chain) return list;
  if (chain.species?.name) list.push(cap(chain.species.name));
  for (const next of chain.evolves_to || []) {
    flattenEvolution(next, list);
  }
  return list;
}

export default {
  command: 'pokedex',
  aliases: ['dex'],
  category: 'pokemon',
  description: 'Get full Pokedex lore, habitat, generation, capture rate, and evolution chain.',
  usage: 'pokedex <name or id>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim().toLowerCase().replace(/\s+/g, '-');
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a Pokemon name or ID.\nUsage: ${prefix}pokedex charizard` },
        { quoted: m }
      );
    }

    try {
      const [monRes, spRes] = await Promise.all([
        fetch(`https://pokeapi.co/api/v2/pokemon/${encodeURIComponent(query)}`, {
          signal: AbortSignal.timeout(12000)
        }),
        fetch(`https://pokeapi.co/api/v2/pokemon-species/${encodeURIComponent(query)}`, {
          signal: AbortSignal.timeout(12000)
        })
      ]);

      if (!monRes.ok || !spRes.ok) {
        return sock.sendMessage(from, { text: `Pokedex entry for "${text.trim()}" not found.` }, { quoted: m });
      }

      const [mon, sp] = await Promise.all([monRes.json(), spRes.json()]);
      let evoLine = 'N/A';
      if (sp.evolution_chain?.url) {
        const evoRes = await fetch(sp.evolution_chain.url, { signal: AbortSignal.timeout(8000) }).catch(() => null);
        if (evoRes?.ok) {
          const evoJson = await evoRes.json();
          const chain = flattenEvolution(evoJson.chain);
          if (chain.length > 0) evoLine = chain.join(' -> ');
        }
      }

      const flavorEntry = (sp.flavor_text_entries || []).find((f) => f.language?.name === 'en');
      const flavor = (flavorEntry?.flavor_text || 'No Pokedex description available.').replace(/[\n\f\r]+/g, ' ');
      const genus = (sp.genera || []).find((g) => g.language?.name === 'en')?.genus || '';
      const eggGroups = (sp.egg_groups || []).map((g) => cap(g.name)).join(', ') || 'Unknown';
      const types = (mon.types || []).map((t) => cap(t.type.name)).join(' / ');

      const caption = [
        `*Pokedex #${sp.id}: ${cap(sp.name)}*${genus ? ` (${genus})` : ''}`,
        `Type: ${types}`,
        `Generation: ${cap((sp.generation?.name || 'unknown').replace('generation-', 'Gen ').toUpperCase())}`,
        `Habitat: ${cap(sp.habitat?.name || 'unknown')} | Capture Rate: ${sp.capture_rate ?? 'N/A'}`,
        `Egg Groups: ${eggGroups}`,
        `Legendary: ${sp.is_legendary ? 'Yes' : 'No'} | Mythical: ${sp.is_mythical ? 'Yes' : 'No'}`,
        `Evolution: ${evoLine}`,
        '',
        `_${flavor}_`
      ].join('\n');

      const art = mon.sprites?.other?.['official-artwork']?.front_default || mon.sprites?.front_default;
      if (art) {
        return sock.sendMessage(from, { image: { url: art }, caption }, { quoted: m, rawFont: true });
      }
      return sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Pokedex lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
