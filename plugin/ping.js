export default {
  command: 'ping',
  aliases: ['speed', 'uptime'],
  category: 'Core',
  description: 'Check bot response speed and system stats',

  async execute({ sock, m, from, plugins }) {
    const start = Date.now();
    const sent = await sock.sendMessage(from, { text: 'Testing speed...' }, { quoted: m });
    const latency = Date.now() - start;

    const memMB = (process.memoryUsage().rss / 1024 / 1024).toFixed(1);
    const up = Math.floor(process.uptime());

    return sock.sendMessage(
      from,
      {
        text:
          `*PONG!*\n\n` +
          `• Speed: ${latency} ms\n` +
          `• Uptime: ${up}s\n` +
          `• RAM: ${memMB} MB\n` +
          `• Node: ${process.version}\n` +
          `• Plugins: ${plugins.size}`,
        edit: sent.key
      }
    );
  }
};
