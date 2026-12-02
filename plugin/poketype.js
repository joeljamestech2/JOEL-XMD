function namesOf(arr = []) {
  return arr.length ? arr.map((x) => x.name.toUpperCase()).join(', ') : 'None';
}

export default {
  command: 'poketype',
  aliases: ['ptype', 'typechart'],
  category: 'pokemon',
  description: 'View offensive and defensive Pokemon type matchups and weaknesses.',
  usage: 'poketype <type>',

  async execute({ sock, m, from, text, prefix }) {
    const typeName = text.trim().toLowerCase();
    if (!typeName) {
      return sock.sendMessage(
        from,
        { text: `Provide a Pokemon type.\nUsage: ${prefix}poketype electric` },
        { quoted: m }
      );
    }

    try {
      const res = await fetch(`https://pokeapi.co/api/v2/type/${encodeURIComponent(typeName)}`, {
        signal: AbortSignal.timeout(12000)
      });
      if (!res.ok) {
        return sock.sendMessage(from, { text: `Pokemon type "${text.trim()}" not found.` }, { quoted: m });
      }

      const data = await res.json();
      const rel = data.damage_relations || {};
      const report = [
        `*Pokemon Type Chart: ${data.name.toUpperCase()}*`,
        '',
        '*Attacking (Offense):*',
        `2x Super Effective vs: ${namesOf(rel.double_damage_to)}`,
        `0.5x Not Very Effective vs: ${namesOf(rel.half_damage_to)}`,
        `0x No Effect vs: ${namesOf(rel.no_damage_to)}`,
        '',
        '*Defending (Defense):*',
        `2x Weak to: ${namesOf(rel.double_damage_from)}`,
        `0.5x Resists: ${namesOf(rel.half_damage_from)}`,
        `0x Immune to: ${namesOf(rel.no_damage_from)}`
      ].join('\n');

      return sock.sendMessage(from, { text: report }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Type lookup failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
