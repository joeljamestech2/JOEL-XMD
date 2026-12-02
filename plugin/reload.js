export default {
  command: 'reload',
  aliases: ['refresh', 'rl'],
  category: 'owner',
  description: 'Hot-reload all plugins without restarting the bot.',
  usage: 'reload',

  async execute({ sock, m, from, isOwner, plugins, reloadPlugins, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    await reloadPlugins();
    return sock.sendMessage(
      from,
      {
        text: `Reloaded plugins successfully.\nTotal loaded: ${plugins.size}\nUse ${prefix}reload anytime after editing /plugin files.`
      },
      { quoted: m }
    );
  }
};
