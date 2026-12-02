export default {
  command: 'reload',
  aliases: ['refresh'],
  category: 'Owner',
  description: 'Reload all plugins without restarting',

  async execute({ sock, m, from, isOwner, reloadPlugins, plugins }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    await reloadPlugins();
    return sock.sendMessage(
      from,
      { text: `Reloaded *${plugins.size}* plugins.` },
      { quoted: m }
    );
  }
};
