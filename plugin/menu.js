export default {
  command: 'menu',
  aliases: ['help', 'list'],
  description: 'Show all available commands',
  async execute({ sock, m, from, config, plugins }) {
    let menuText = `╭━━━〔 *${config.BOT_NAME}* 〕━━━╮\n`;
    menuText += `┃ Developer : ${config.DEVELOPER}\n`;
    menuText += `┃ Prefix    : ${config.PREFIX}\n`;
    menuText += `┃ Mode      : ${config.MODE}\n`;
    menuText += `╰━━━━━━━━━━━━━━━━━━━╯\n\n`;
    menuText += `*Commands:*\n`;

    for (const plugin of plugins.values()) {
      menuText += `• *${config.PREFIX}${plugin.command}* — ${plugin.description || 'No description'}\n`;
    }

    await sock.sendMessage(from, { text: menuText }, { quoted: m });
  }
};
