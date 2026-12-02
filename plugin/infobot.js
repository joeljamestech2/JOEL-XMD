import os from 'os';

function formatBytes(bytes) {
  const mb = bytes / (1024 * 1024);
  if (mb >= 1024) return `${(mb / 1024).toFixed(2)} GB`;
  return `${mb.toFixed(1)} MB`;
}

function formatUptime(seconds) {
  const total = Math.floor(seconds);
  const days = Math.floor(total / 86400);
  const hours = Math.floor((total % 86400) / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  return `${days}d ${hours}h ${minutes}m ${secs}s`;
}

export default {
  command: 'infobot',
  aliases: ['botinfo', 'info'],
  category: 'general',
  description: 'View detailed bot configuration and host system metrics.',
  usage: 'infobot',

  async execute({ sock, m, from, config, plugins, prefix }) {
    const totalMem = os.totalmem();
    const freeMem = os.freemem();
    const usedMem = totalMem - freeMem;
    const processRam = process.memoryUsage().rss;

    const lines = [
      `*${config.BOT_NAME} Info*`,
      '',
      `Developer: ${config.DEVELOPER}`,
      `Owner: ${config.OWNER_NAME}`,
      `Prefix: ${prefix}`,
      `Mode: ${config.MODE}`,
      `Plugins Loaded: ${plugins.size}`,
      `Uptime: ${formatUptime(process.uptime())}`,
      '',
      '*System*',
      `Platform: ${os.platform()} (${os.arch()})`,
      `Node.js: ${process.version}`,
      `Process RAM: ${formatBytes(processRam)}`,
      `Host RAM: ${formatBytes(usedMem)} / ${formatBytes(totalMem)}`,
      `Repo: ${config.REPO_URL}`
    ];

    return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m });
  }
};
