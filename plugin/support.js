export default {
  command: 'support',
  aliases: ['sup', 'gc'],
  category: 'tools',
  description: 'Display official bot support links, repository, and owner contact.',
  usage: 'support',

  async execute({ sock, m, from, config, prefix }) {
    const ownerDigits = (config.OWNER_NUMBER || '').replace(/\D/g, '');
    const lines = [
      `*${config.BOT_NAME} Support*`,
      '',
      `Developer: ${config.DEVELOPER}`,
      `Owner: ${config.OWNER_NAME}`,
      ownerDigits ? `Owner WhatsApp: https://wa.me/${ownerDigits}` : '',
      `Repository: ${config.REPO_URL}`,
      `Issues & Updates: ${config.REPO_URL}/issues`,
      '',
      `Type ${prefix}menu to see all commands.`
    ].filter(Boolean);

    return sock.sendMessage(
      from,
      { text: lines.join('\n') },
      { quoted: m, rawFont: true }
    );
  }
};
