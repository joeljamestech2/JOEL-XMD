export default {
  command: 'ping',
  aliases: ['speed', 'p'],
  category: 'general',
  description: 'Check bot response speed and latency.',
  usage: 'ping',

  async execute({ sock, m, from, config }) {
    const start = Date.now();
    const sent = await sock.sendMessage(
      from,
      { text: `Testing ${config.BOT_NAME} speed...` },
      { quoted: m }
    );
    const latency = Date.now() - start;

    const resultText = `*${config.BOT_NAME} Pong!*\nLatency: ${latency} ms`;
    try {
      await sock.sendMessage(from, { text: resultText, edit: sent.key });
    } catch {
      await sock.sendMessage(from, { text: resultText }, { quoted: m });
    }
  }
};
