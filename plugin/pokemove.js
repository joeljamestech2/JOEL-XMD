function cap(s = '') {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default {
  command: 'pokemove',
  aliases: ['pmove'],
  category: 'pokemon',
  description: 'Inspect any Pokemon move power, accuracy, PP, type, and effect.',
  usage: 'pokemove <move_name>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim().toLowerCase().replace(/\s+/g, '-');
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a Pokemon move name.\nUsage: ${prefix}pokemove thunderbolt` },
        { quoted: m }
      );
    }

    try {
      const res = await fetch(`https://pokeapi.co/api/v2/move/${encodeURIComponent(query)}`, {
        signal: AbortSignal.timeout(12000)
      });
      if (!res.ok) {
        return sock.sendMessage(from, { text: `Pokemon move "${text.trim()}" not found.` }, { quoted: m });
      }

      const mv = await res.json();
      const effectEntry = (mv.effect_entries || []).find((e) => e.language?.name === 'en');
      const effectText = (effectEntry?.short_effect || effectEntry?.effect || 'No effect text available.')
        .replace(/\$effect_chance/g, String(mv.effect_chance ?? 0));

      const msg = [
        `*Move: ${cap(mv.name.replace(/-/g, ' '))}*`,
        `Type: ${cap(mv.type?.name || 'unknown')} | Category: ${cap(mv.damage_class?.name || 'status')}`,
        `Power: ${mv.power ?? '--'} | Accuracy: ${mv.accuracy ?? '--'}% | PP: ${mv.pp ?? '--'}`,
        `Priority: ${mv.priority ?? 0}`,
        '',
        `Effect: ${effectText}`
      ].join('\n');

      return sock.sendMessage(from, { text: msg }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Move lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
