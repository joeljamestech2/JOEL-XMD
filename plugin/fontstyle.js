import {
  getUserFont,
  setUserFont,
  getDefaultFont,
  setDefaultFont,
  isValidFont,
  normalizeStyle,
  previewFonts
} from '../library/fonts.js';

const cleanArg = (val = '') => String(val).replace(/[{}]/g, '').trim();

export default {
  command: 'font',
  aliases: ['fonts', 'setfont', 'fontstyle'],
  category: 'Settings',
  description: 'Choose or preview your bot font style',

  async execute({ sock, m, from, sender, args, prefix, isOwner }) {
    if (!args.length) {
      const current = getUserFont(sender);
      const botDefault = getDefaultFont();
      const msg =
        `*JOEL-XMD FONT STYLES*\n\n` +
        `Your active font: *${current}*\n` +
        `Bot default font: *${botDefault}*\n\n` +
        `*Usage:*\n` +
        `• ${prefix}font <font name> — set your font\n` +
        `• ${prefix}font normal — reset to normal\n` +
        (isOwner ? `• ${prefix}font default <font name> — set default for everyone\n` : '') +
        `\n*Available Styles:*\n` +
        previewFonts('JOEL-XMD');

      return sock.sendMessage(from, { text: msg }, { quoted: m, rawFont: true });
    }

    const first = cleanArg(args[0]).toLowerCase();

    if (first === 'default' || first === 'all' || first === 'global') {
      if (!isOwner) {
        return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
      }
      const style = cleanArg(args.slice(1).join(' '));
      if (!style || !isValidFont(style)) {
        return sock.sendMessage(
          from,
          { text: `Invalid font style. Use *${prefix}font* to see available styles.` },
          { quoted: m }
        );
      }
      const key = normalizeStyle(style);
      setDefaultFont(key);
      setUserFont(sender, key);
      return sock.sendMessage(
        from,
        { text: `Default bot font updated to *${key}* for all users.` },
        { quoted: m }
      );
    }

    const chosen = cleanArg(args.join(' '));
    if (!isValidFont(chosen)) {
      return sock.sendMessage(
        from,
        { text: `Unknown font "${chosen}". Run *${prefix}font* to view valid styles.` },
        { quoted: m }
      );
    }

    const key = normalizeStyle(chosen);
    setUserFont(sender, key);

    const extra = isOwner
      ? `\n(Tip: Use *${prefix}font default ${key}* to apply it to everyone.)`
      : '';

    return sock.sendMessage(
      from,
      { text: `Font style updated to *${key}*!${extra}` },
      { quoted: m }
    );
  }
};
