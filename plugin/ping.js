export default {
  command: 'ping',
  aliases: ['speed'],
  description: 'Check bot response speed',
  async execute({ sock, m, from, config }) {
    const start = Date.now();
    const sent = await sock.sendMessage(from, { text: 'Pinging...' }, { quoted: m });
    const latency = Date.now() - start;

    await sock.sendMessage(from, {
      text: `*${config.BOT_NAME} Pong!*\nLatency: *${latency}ms*`,
      edit: sent.key
    });
  }
};
