export default {
  command: 'asmaulhusna',
  aliases: ['99names', 'allahnames'],
  category: 'religion',
  description: 'View the 99 Names of Allah with transliteration and meaning.',
  usage: 'asmaulhusna [1-99 | search]',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();

    try {
      const num = Number(query);
      if (query && Number.isInteger(num) && num >= 1 && num <= 99) {
        const res = await fetch(`https://api.aladhan.com/v1/asmaAlHusna/${num}`);
        if (!res.ok) throw new Error(`API HTTP ${res.status}`);
        const json = await res.json();
        const item = json?.data?.[0];
        if (!item) throw new Error('Entry not found');

        return sock.sendMessage(
          from,
          {
            text: [
              `*Asma ul Husna #${item.number}*`,
              `Arabic: ${item.name}`,
              `Transliteration: ${item.transliteration}`,
              `Meaning: ${item.en?.meaning || 'N/A'}`
            ].join('\n')
          },
          { quoted: m, rawFont: true }
        );
      }

      const res = await fetch('https://api.aladhan.com/v1/asmaAlHusna');
      if (!res.ok) throw new Error(`API HTTP ${res.status}`);
      const json = await res.json();
      let list = json?.data || [];

      if (query) {
        const q = query.toLowerCase();
        list = list.filter(
          (item) =>
            item.transliteration?.toLowerCase().includes(q) ||
            item.en?.meaning?.toLowerCase().includes(q)
        );
        if (list.length === 0) {
          return sock.sendMessage(from, { text: `No name matching "${query}".` }, { quoted: m });
        }
      }

      const lines = [
        `*Asma ul Husna (${list.length} Names)*`,
        '',
        ...list.map(
          (item) => `${item.number}. ${item.name} — ${item.transliteration} (${item.en?.meaning || ''})`
        ),
        '',
        `Inspect one: ${prefix}asmaulhusna 1`
      ];

      return sock.sendMessage(
        from,
        { text: lines.join('\n').slice(0, 3900) },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Asma ul Husna failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
