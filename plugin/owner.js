const THUMBNAIL_URL =
  'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/library/amessg.jpeg';
const FORWARDED_NEWSLETTER_JID = '120363414778680194@newsletter';

export default {
  command: 'dev',
  aliases: ['developer', 'creator', 'joel'],
  category: 'general',
  description: 'Send the developer contact vCard.',
  usage: 'dev',

  async execute({ sock, m, from, config }) {
    const botName = config?.BOT_NAME || 'JOEL-XMD';
    const developer = config?.DEVELOPER || 'joeljamestech';
    const repoUrl = config?.REPO_URL || 'https://github.com/joeljamestech2/JOEL-XMD';
    const devNumber = '255781144539';

    const vcard = [
      'BEGIN:VCARD',
      'VERSION:3.0',
      `FN:${developer}`,
      `ORG:${botName} (${developer} inc);`,
      `TEL;type=CELL;type=VOICE;waid=${devNumber}:+${devNumber}`,
      `URL:${repoUrl}`,
      'END:VCARD'
    ].join('\n');

    return sock.sendMessage(
      from,
      {
        contacts: {
          displayName: developer,
          contacts: [{ vcard }]
        },
        contextInfo: {
          forwardingScore: 999,
          isForwarded: true,
          forwardedNewsletterMessageInfo: {
            newsletterJid: FORWARDED_NEWSLETTER_JID,
            newsletterName: botName,
            serverMessageId: 1
          },
          externalAdReply: {
            title: `${developer} — DEVELOPER`,
            body: `${botName} | joeljamestech inc`,
            thumbnailUrl: THUMBNAIL_URL,
            sourceUrl: repoUrl,
            mediaType: 1,
            renderLargerThumbnail: true
          }
        }
      },
      { quoted: m }
    );
  }
};
