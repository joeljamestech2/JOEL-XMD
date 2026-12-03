function formatUptime(seconds) {
  const total = Math.floor(seconds);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;

  const parts = [];
  if (days) parts.push(`${days}d`);
  if (hours) parts.push(`${hours}h`);
  if (minutes) parts.push(`${minutes}m`);
  parts.push(`${secs}s`);
  return parts.join(' ');
}

const ALIVE_IMAGE_URL =
  'https://raw.githubusercontent.com/joeljamestech2/JOEL-XMD/refs/heads/main/library/amessg.jpeg';
const FORWARDED_NEWSLETTER_JID = '120363414778680194@newsletter';

export default {
  command: 'alive',
  aliases: ['bot', 'status'],
  category: 'general',
  description: 'Check if the bot is online and view runtime status.',
  usage: 'alive',

  async execute({ sock, m, from, config, plugins, prefix }) {
    const uptime = formatUptime(process.uptime());
    const botName = config?.BOT_NAME || 'JOEL-XMD';
    const ownerName = config?.OWNER_NAME || 'joeljamestech';
    const developer = config?.DEVELOPER || 'joeljamestech';
    const repoUrl = config?.REPO_URL || 'https://github.com/joeljamestech2/JOEL-XMD';
    const mode = config?.MODE || 'public';
    const pluginCount = plugins?.size ?? 0;

    const caption = [
      `╭─❍「 ${botName} 」❍`,
      `│ *👑 owner: ${ownerName}`,
      `│ *👑 mode: ${mode}`,
      `│ *👑 prefix: ${prefix}`,
      `│ *⏱️ uptime: ${uptime}`,
      `│ *🧩 plugins: ${pluginCount}`,
      `│ *💸 status: online`,
      `│ *🌟 theme: joelXtech`,
      `╰─────❍`,
      `> *Repo:* ${repoUrl}`
    ].join('\n');

    return sock.sendMessage(
      from,
      {
        image: { url: ALIVE_IMAGE_URL },
        caption,
        contextInfo: {
          forwardingScore: 999,
          isForwarded: true,
          forwardedNewsletterMessageInfo: {
            newsletterJid: FORWARDED_NEWSLETTER_JID,
            newsletterName: botName,
            serverMessageId: 1
          },
          externalAdReply: {
            title: `${botName} — ALIVE`,
            body: `Developer: ${developer}`,
            thumbnailUrl: ALIVE_IMAGE_URL,
            sourceUrl: repoUrl,
            mediaType: 1,
            renderLargerThumbnail: false
          }
        }
      },
      { quoted: m }
    );
  }
};
