import { getUserFont } from '../library/fonts.js';

function formatUptime(seconds) {
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  return `${d}d ${h}h ${m}m ${s}s`;
}

export default {
  command: 'menu',
  aliases: ['help', 'allmenu'],
  category: 'Core',
  description: 'Display all available bot commands',

  async execute({ sock, m, from, sender, prefix, config, plugins }) {
    const categories = new Map();

    for (const p of plugins.values()) {
      const cat = p.category || 'General';
      if (!categories.has(cat)) categories.set(cat, []);
      categories.get(cat).push(p);
    }

    let menuText =
      `╭━━━ *${config.BOT_NAME}* ━━━╮\n` +
      `│ Owner: ${config.OWNER_NAME}\n` +
      `│ Prefix: ${prefix}\n` +
      `│ Mode: ${config.MODE}\n` +
      `│ Font: ${getUserFont(sender)}\n` +
      `│ Plugins: ${plugins.size}\n` +
      `│ Uptime: ${formatUptime(process.uptime())}\n` +
      `╰━━━━━━━━━━━━━━━━━━╯\n\n`;

    for (const [cat, list] of categories.entries()) {
      menuText += `*┌─「 ${cat} 」*\n`;
      for (const p of list.sort((a, b) => a.command.localeCompare(b.command))) {
        menuText += `│ • ${prefix}${p.command}${p.description ? ` — ${p.description}` : ''}\n`;
      }
      menuText += `*└───────────────*\n\n`;
    }

    return sock.sendMessage(from, { text: menuText.trim() }, { quoted: m });
  }
};
