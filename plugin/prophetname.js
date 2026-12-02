const PROPHETS = [
  { num: 1, name: 'Adam (آدم)', title: 'First Prophet & Father of Mankind' },
  { num: 2, name: 'Idris (إدريس)', title: 'Enoch — Known for Wisdom & Knowledge' },
  { num: 3, name: 'Nuh (نوح)', title: 'Noah — Builder of the Ark' },
  { num: 4, name: 'Hud (هود)', title: 'Sent to the People of Aad' },
  { num: 5, name: 'Salih (صالح)', title: 'Sent to the People of Thamud' },
  { num: 6, name: 'Ibrahim (إبراهيم)', title: 'Abraham — Khalilullah (Friend of Allah)' },
  { num: 7, name: 'Lut (لوط)', title: 'Lot — Sent to Sodom and Gomorrah' },
  { num: 8, name: 'Ismail (إسماعيل)', title: 'Ishmael — Ancestor of the Arabs' },
  { num: 9, name: 'Ishaq (إسحاق)', title: 'Isaac — Son of Ibrahim' },
  { num: 10, name: 'Yaqub (يعقوب)', title: 'Jacob (Israel) — Father of the Twelve Tribes' },
  { num: 11, name: 'Yusuf (يوسف)', title: 'Joseph — Interpreter of Dreams' },
  { num: 12, name: 'Ayyub (أيوب)', title: 'Job — Symbol of Patience' },
  { num: 13, name: 'Shuayb (شعيب)', title: 'Jethro — Sent to the People of Madyan' },
  { num: 14, name: 'Musa (موسى)', title: 'Moses — Kalimullah (Spoke with Allah)' },
  { num: 15, name: 'Harun (هارون)', title: 'Aaron — Brother & Helper of Musa' },
  { num: 16, name: 'Dhul-Kifl (ذو الكفل)', title: 'Ezekiel — Known for Steadfastness' },
  { num: 17, name: 'Dawud (داوود)', title: 'David — Given the Zabur (Psalms)' },
  { num: 18, name: 'Sulaiman (سليمان)', title: 'Solomon — King & Prophet of Wisdom' },
  { num: 19, name: 'Ilyas (إلياس)', title: 'Elijah — Sent against Baal Worship' },
  { num: 20, name: 'Al-Yasa (اليسع)', title: 'Elisha — Successor to Ilyas' },
  { num: 21, name: 'Yunus (يونس)', title: 'Jonah — Dhul-Nun (Companion of the Whale)' },
  { num: 22, name: 'Zakariya (زكريا)', title: 'Zechariah — Guardian of Maryam' },
  { num: 23, name: 'Yahya (يحيى)', title: 'John the Baptist — Noble & Chaste' },
  { num: 24, name: 'Isa (عيسى)', title: 'Jesus — Al-Masih, Given the Injil' },
  { num: 25, name: 'Muhammad (محمد ﷺ)', title: 'Khatam an-Nabiyyin (Seal of the Prophets)' }
];

export default {
  command: 'prophetname',
  aliases: ['prophets', 'anbiya'],
  category: 'religion',
  description: 'List the 25 Prophets mentioned in the Quran or look up details by number/name.',
  usage: 'prophetname [1-25 | name]',

  async execute({ sock, m, from, text, prefix }) {
    const query = text.trim();

    if (query) {
      const num = Number(query);
      if (Number.isInteger(num) && num >= 1 && num <= 25) {
        const p = PROPHETS[num - 1];
        return sock.sendMessage(
          from,
          { text: `*Prophet #${p.num}*\nName: ${p.name}\nNote: ${p.title}` },
          { quoted: m, rawFont: true }
        );
      }

      const q = query.toLowerCase();
      const matched = PROPHETS.filter(
        (p) => p.name.toLowerCase().includes(q) || p.title.toLowerCase().includes(q)
      );
      if (matched.length > 0) {
        return sock.sendMessage(
          from,
          {
            text: matched.map((p) => `${p.num}. *${p.name}*\n   ${p.title}`).join('\n\n')
          },
          { quoted: m, rawFont: true }
        );
      }
      return sock.sendMessage(from, { text: `No prophet found matching "${query}".` }, { quoted: m });
    }

    const lines = [
      '*25 Prophets Mentioned in the Quran*',
      '',
      ...PROPHETS.map((p) => `${p.num}. ${p.name} — ${p.title}`),
      '',
      `Lookup: ${prefix}prophetname Musa`
    ];

    return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
  }
};
