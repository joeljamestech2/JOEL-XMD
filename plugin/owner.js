export default {
  command: 'owner',
  aliases: ['creator', 'dev'],
  category: 'general',
  description: 'Display bot owner contact card and developer links.',
  usage: 'owner',

  async execute({ sock, m, from, config }) {
    const ownerDigits = (config.OWNER_NUMBER || '').replace(/\D/g, '');
    const ownerName = config.OWNER_NAME || config.DEVELOPER || 'Owner';

    if (ownerDigits) {
      const vcard = [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${ownerName}`,
        `ORG:${config.BOT_NAME};`,
        `TEL;type=CELL;type=VOICE;waid=${ownerDigits}:+${ownerDigits}`,
        'END:VCARD'
      ].join('\n');

      await sock.sendMessage(
        from,
        {
          contacts: {
            displayName: ownerName,
            contacts: [{ vcard }]
          }
        },
        { quoted: m }
      );
    }

    const lines = [
      `*${config.BOT_NAME} Owner*`,
      `Name: ${ownerName}`,
      ownerDigits ? `WhatsApp: https://wa.me/${ownerDigits}` : '',
      `Developer: ${config.DEVELOPER}`,
      `Repo: ${config.REPO_URL}`
    ].filter(Boolean);

    return sock.sendMessage(
      from,
      { text: lines.join('\n') },
      { quoted: m, rawFont: true }
    );
  }
};
