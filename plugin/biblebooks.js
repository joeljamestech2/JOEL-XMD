const OLD_TESTAMENT = [
  'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth',
  '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra',
  'Nehemiah', 'Esther', 'Job', 'Psalms', 'Proverbs', 'Ecclesiastes', 'Song of Solomon',
  'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
  'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi'
];

const NEW_TESTAMENT = [
  'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians',
  'Galatians', 'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians',
  '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter', '2 Peter',
  '1 John', '2 John', '3 John', 'Jude', 'Revelation'
];

export default {
  command: 'biblebooks',
  aliases: ['books', 'oldnew'],
  category: 'religion',
  description: 'List all 66 books of the Old and New Testaments.',
  usage: 'biblebooks [old|new]',

  async execute({ sock, m, from, args, prefix }) {
    const filter = (args[0] || '').toLowerCase();
    const parts = ['*Books of the Bible (66)*', ''];

    if (!filter || filter === 'old' || filter === 'ot') {
      parts.push(`*Old Testament (${OLD_TESTAMENT.length})*`);
      parts.push(OLD_TESTAMENT.map((b, i) => `${i + 1}. ${b}`).join('\n'));
      parts.push('');
    }

    if (!filter || filter === 'new' || filter === 'nt') {
      parts.push(`*New Testament (${NEW_TESTAMENT.length})*`);
      parts.push(NEW_TESTAMENT.map((b, i) => `${i + 1}. ${b}`).join('\n'));
      parts.push('');
    }

    parts.push(`Read a verse: ${prefix}bible Psalms 23:1`);
    return sock.sendMessage(from, { text: parts.join('\n').trim() }, { quoted: m });
  }
};
