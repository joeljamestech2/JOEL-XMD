function cap(s = '') {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export default {
  command: 'shiny',
  aliases: ['pokeshiny'],
  category: 'pokemon',
  description: 'View the high-resolution shiny artwork and sprite for any Pokemon.',
  usage: 'shiny <pokemon_name or id>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim().toLowerCase().replace(/\s+/g, '-');
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a Pokemon name or ID.\nUsage: ${prefix}shiny rayquaza` },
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
      const shinyUrl =
        p.sprites?.other?.['official-artwork']?.front_shiny ||
        p.sprites?.other?.home?.front_shiny ||
        p.sprites?.front_shiny;

      if (!shinyUrl) {
        return sock.sendMessage(from, { text: `No shiny sprite available for ${cap(p.name)}.` }, { quoted: m });
      }

      const types = (p.types || []).map((t) => cap(t.type.name)).join(' / ');
      const caption = `*Shiny #${p.id} ${cap(p.name)}*\nType: ${types}`;

      return sock.sendMessage(from, { image: { url: shinyUrl }, caption }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Shiny lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
