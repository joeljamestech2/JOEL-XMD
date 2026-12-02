function cap(s = '') {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default {
  command: 'pokeability',
  aliases: ['pability'],
  category: 'pokemon',
  description: 'Look up any Pokemon ability effect and notable Pokemon that have it.',
  usage: 'pokeability <ability_name>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim().toLowerCase().replace(/\s+/g, '-');
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a Pokemon ability name.\nUsage: ${prefix}pokeability intimidate` },
        { quoted: m }
      );
    }

    try {
      const res = await fetch(`https://pokeapi.co/api/v2/ability/${encodeURIComponent(query)}`, {
        signal: AbortSignal.timeout(12000)
      });
      if (!res.ok) {
        return sock.sendMessage(from, { text: `Pokemon ability "${text.trim()}" not found.` }, { quoted: m });
      }

      const ab = await res.json();
      const effectEntry = (ab.effect_entries || []).find((e) => e.language?.name === 'en');
      const flavorEntry = (ab.flavor_text_entries || []).find((e) => e.language?.name === 'en');
      const mons = (ab.pokemon || [])
        .slice(0, 10)
        .map((p) => cap(p.pokemon?.name || ''))
        .filter(Boolean)
        .join(', ');

      const msg = [
        `*Ability: ${cap(ab.name.replace(/-/g, ' '))}*`,
        `Introduced: ${cap((ab.generation?.name || 'unknown').replace('generation-', 'Gen ').toUpperCase())}`,
        '',
        `Effect: ${(effectEntry?.short_effect || flavorEntry?.flavor_text || 'No description available.').replace(/\s+/g, ' ')}`,
        '',
        mons ? `Notable Pokemon: ${mons}` : ''
      ]
        .filter(Boolean)
        .join('\n');

      return sock.sendMessage(from, { text: msg }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Ability lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
