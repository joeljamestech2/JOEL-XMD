export default {
  command: 'pokecard',
  aliases: ['ptcg', 'tcg'],
  category: 'pokemon',
  description: 'Search official Pokemon TCG cards with high-resolution artwork, HP, rarity, and attacks.',
  usage: 'pokecard <card_name>',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();
    if (!query) {
      return sock.sendMessage(
        from,
        { text: `Provide a Pokemon TCG card name.\nUsage: ${prefix}pokecard Charizard` },
        { quoted: m }
      );
    }

    try {
      const listRes = await fetch(
        `https://api.tcgdex.net/v2/en/cards?name=${encodeURIComponent(query)}`,
        { signal: AbortSignal.timeout(12000) }
      );
      if (!listRes.ok) throw new Error(`TCGdex HTTP ${listRes.status}`);

      const cards = await listRes.json();
      const hit = (Array.isArray(cards) ? cards : []).find((c) => c.image) || cards?.[0];
      if (!hit) {
        return sock.sendMessage(from, { text: `No Pokemon TCG cards found for "${query}".` }, { quoted: m });
      }

      const detailRes = await fetch(`https://api.tcgdex.net/v2/en/cards/${encodeURIComponent(hit.id)}`, {
        signal: AbortSignal.timeout(10000)
      }).catch(() => null);
      const card = detailRes?.ok ? await detailRes.json() : hit;

      const attacks = (card.attacks || [])
        .map((a) => `- ${a.name}${a.damage ? ` (${a.damage})` : ''}`)
        .join('\n');

      const caption = [
        `*${card.name || hit.name}*`,
        card.set?.name ? `Set: ${card.set.name}` : '',
        card.hp ? `HP: ${card.hp}` : '',
        card.types?.length ? `Type: ${card.types.join(', ')}` : '',
        card.rarity ? `Rarity: ${card.rarity}` : '',
        card.illustrator ? `Illustrator: ${card.illustrator}` : '',
        attacks ? `\n*Attacks:*\n${attacks}` : ''
      ]
        .filter(Boolean)
        .join('\n');

      const imageUrl = card.image ? `${card.image}/high.webp` : hit.image ? `${hit.image}/high.webp` : null;
      if (imageUrl) {
        return sock.sendMessage(from, { image: { url: imageUrl }, caption }, { quoted: m, rawFont: true });
      }
      return sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Pokemon TCG search failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
