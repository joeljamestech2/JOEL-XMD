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

export default {
  command: 'alive',
  aliases: ['bot', 'status'],
  category: 'general',
  description: 'Check if the bot is online and view runtime status.',
  usage: 'alive',

  async execute({ sock, m, from, config, plugins, prefix }) {
    const uptime = formatUptime(process.uptime());
    const text = [
      `*${config.BOT_NAME} is Online!*`,
      '',
      `Owner: ${config.OWNER_NAME}`,
      `Prefix: ${prefix}`,
      `Mode: ${config.MODE}`,
      `Uptime: ${uptime}`,
      `Plugins: ${plugins.size}`,
      `Repo: ${config.REPO_URL}`
    ].join('\n');

    return sock.sendMessage(from, { text }, { quoted: m });
  }
};
