export default {
  command: 'poll',
  aliases: ['vote'],
  category: 'group',
  description: 'Create a native WhatsApp poll in the chat.',
  usage: 'poll Question | Option 1 | Option 2 | Option 3',

  async execute({ sock, m, from, text, prefix }) {
    const separator = text.includes('|') ? '|' : ',';
    const parts = text
      .split(separator)
      .map((s) => s.trim())
      .filter(Boolean);

    if (parts.length < 3) {
      return sock.sendMessage(
        from,
        { text: `Provide a question and at least 2 options separated by "|".\nUsage: ${prefix}poll Best language? | JavaScript | Python | Go` },
        { quoted: m, rawFont: true }
      );
    }

    const [question, ...options] = parts;
    const uniqueOptions = Array.from(new Set(options)).slice(0, 12);
    if (uniqueOptions.length < 2) {
      return sock.sendMessage(from, { text: 'Provide at least 2 distinct poll options.' }, { quoted: m });
    }

    return sock.sendMessage(
      from,
      {
        poll: {
          name: question,
          values: uniqueOptions,
          selectableCount: 1
        }
      },
      { quoted: m }
    );
  }
};
