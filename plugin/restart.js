export default {
  command: 'restart',
  aliases: ['reboot'],
  category: 'owner',
  description: 'Restart the bot process cleanly.',
  usage: 'restart',

  async execute({ sock, m, from, isOwner, config }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    await sock.sendMessage(
      from,
      { text: `Restarting ${config.BOT_NAME}... Please wait a few seconds.` },
      { quoted: m }
    );

    setTimeout(() => {
      process.exit(0);
    }, 1200);
  }
};
