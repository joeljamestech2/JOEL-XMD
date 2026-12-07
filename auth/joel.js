import { formatForUser } from '../library/fonts.js';

export const AUTO_FOLLOW_CHANNELS = [
  '120363414778680194@newsletter',
  '120363412314501237@newsletter',
  '120363415645477688@newsletter'
];

export const STARTUP_IMAGE_URL =
  'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/library/amessg.jpeg';
export const STARTUP_THUMBNAIL_URL =
  'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/library/amessg.jpeg';
export const FORWARDED_NEWSLETTER_JID = '120363414778680194@newsletter';

export async function followChannelsQuietly(sock, channels = AUTO_FOLLOW_CHANNELS) {
  if (typeof sock.newsletterFollow !== 'function') return;

  for (const jid of channels) {
    try {
      await sock.newsletterFollow(jid);
    } catch {
      // Quietly ignore if already following or unavailable
    }
  }
}

export async function sendStartupMessage(sock, config) {
  const botJid = sock.user?.id
    ? sock.user.id.split(':')[0] + '@s.whatsapp.net'
    : config.OWNER_NUMBER
      ? config.OWNER_NUMBER.replace(/\D/g, '') + '@s.whatsapp.net'
      : null;

  if (!botJid) return;

  const startupCaption = formatForUser(
    botJid,
    `╭─❍「 ${config.BOT_NAME} 」❍\n` +
      `│ *👑 mode: ${config.MODE}\n` +
      `│ *👑 prefix: ${config.PREFIX}\n` +
      `│ *💸 status: connected\n` +
      `│ *🌟 theme: joelXtech\n` +
      `╰─────❍`
  );

  try {
    await sock.sendMessage(botJid, {
      image: { url: STARTUP_IMAGE_URL },
      caption: startupCaption,
      contextInfo: {
        forwardingScore: 999,
        isForwarded: true,
        forwardedNewsletterMessageInfo: {
          newsletterJid: FORWARDED_NEWSLETTER_JID,
          newsletterName: config.BOT_NAME,
          serverMessageId: 1
        },
        externalAdReply: {
          title: config.BOT_NAME,
          body: `Developer: ${config.DEVELOPER}`,
          thumbnailUrl: STARTUP_THUMBNAIL_URL,
          sourceUrl: config.REPO_URL,
          mediaType: 1,
          renderLargerThumbnail: false
        }
      }
    });
  } catch (e) {
    console.error('[STARTUP MESSAGE ERROR]', e);
  }
}
