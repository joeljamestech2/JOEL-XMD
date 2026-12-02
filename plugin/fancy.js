import { applyFont, isValidFont, getFontList } from '../library/fonts.js';

export default {
  command: 'style',
  aliases: ['fancy', 'fancytext'],
  category: 'Tools',
  description: 'Convert text into stylish Unicode fonts',

  async execute({ sock, m, from, args, text, prefix }) {
    if (!text) {
      return sock.sendMessage(
        from,
        {
          text:
            `*Usage:*\n` +
            `• ${prefix}style <font> <text>\n` +
            `• ${prefix}style <text> (shows all styles)\n\n` +
            `Example: ${prefix}style bold Hello World`
        },
        { quoted: m }
      );
    }

    const maybeStyle = args[0];
    if (args.length >= 2 && isValidFont(maybeStyle)) {
      const content = args.slice(1).join(' ');
      const styled = applyFont(content, maybeStyle, { preserveTokens: false });
      return sock.sendMessage(from, { text: styled }, { quoted: m, rawFont: true });
    }

    const allStyled = getFontList()
      .filter((f) => f.key !== 'normal')
      .map((f) => `*${f.key}:*\n${applyFont(text, f.key, { preserveTokens: false })}`)
      .join('\n\n');

    return sock.sendMessage(from, { text: allStyled }, { quoted: m, rawFont: true });
  }
};
