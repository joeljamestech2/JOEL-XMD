export default {
  command: 'leave',
  aliases: ['left', 'exit'],
  category: 'owner',
  description: 'Make the bot leave the current group.',
  usage: 'leave',

  async execute({ sock, m, from, isOwner, isGroup, config }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used inside a group.' }, { quoted: m });
    }

    await sock.sendMessage(from, { text: `${config.BOT_NAME} is leaving this group. Goodbye!` }, { quoted: m });
    await sock.groupLeave(from);
  }
};
