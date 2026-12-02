function cap(s = '') {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default {
  command: 'pokeitem',
  aliases: ['pitem'],
  category: 'pokemon',
  description: 'Look up any Pokemon item, berry, or Pokeball with sprite and effect.',
  usage: 'pokeitem <item_name>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim().toLowerCase().replace(/\s+/g, '-');
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a Pokemon item name.\nUsage: ${prefix}pokeitem master ball` },
        { quoted: m }
      );
    }

    try {
      const res = await fetch(`https://pokeapi.co/api/v2/item/${encodeURIComponent(query)}`, {
        signal: AbortSignal.timeout(12000)
      });
      if (!res.ok) {
        return sock.sendMessage(from, { text: `Pokemon item "${text.trim()}" not found.` }, { quoted: m });
      }

      const item = await res.json();
      const effectEntry = (item.effect_entries || []).find((e) => e.language?.name === 'en');
      const flavorEntry = (item.flavor_text_entries || []).find((e) => e.language?.name === 'en');

      const caption = [
        `*Item: ${cap(item.name.replace(/-/g, ' '))}*`,
        `Category: ${cap((item.category?.name || 'unknown').replace(/-/g, ' '))}`,
        `Cost: ${item.cost ?? 0} PokeDollars`,
        '',
        (effectEntry?.short_effect || flavorEntry?.text || 'No effect details available.').replace(/\s+/g, ' ')
      ].join('\n');

      if (item.sprites?.default) {
        return sock.sendMessage(
          from,
          { image: { url: item.sprites.default }, caption },
          { quoted: m, rawFont: true }
        );
      }
      return sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Item lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
