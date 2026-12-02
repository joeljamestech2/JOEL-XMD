export default {
  command: 'pick',
  aliases: ['randommember', 'choose'],
  category: 'group',
  description: 'Randomly pick a member from the current group.',
  usage: 'pick [optional label/question]',

  async execute({ sock, m, from, text, isGroup }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const participants = meta.participants || [];
    if (participants.length === 0) {
      return sock.sendMessage(from, { text: 'No participants found.' }, { quoted: m });
    }

    const picked = participants[Math.floor(Math.random() * participants.length)];
    const label = text.trim() ? `*${text.trim()}*\n` : '*Random Pick*\n';

    return sock.sendMessage(
      from,
      {
        text: `${label}Selected: @${picked.id.split('@')[0]}`,
        mentions: [picked.id]
      },
      { quoted: m, rawFont: true }
    );
  }
};
