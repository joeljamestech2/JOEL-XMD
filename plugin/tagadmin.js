export default {
  command: 'tagadmin',
  aliases: ['admins', 'tagadmins'],
  category: 'group',
  description: 'Mention all admins in the current group.',
  usage: 'tagadmin [message]',

  async execute({ sock, m, from, text, isGroup }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const admins = meta.participants
      .filter((p) => p.admin === 'admin' || p.admin === 'superadmin')
      .map((p) => p.id);

    if (admins.length === 0) {
      return sock.sendMessage(from, { text: 'No admins found.' }, { quoted: m });
    }

    const lines = [
      `*Group Admins (${admins.length})*`,
      text.trim() ? `\n${text.trim()}\n` : '',
      ...admins.map((jid, i) => `${i + 1}. @${jid.split('@')[0]}`)
    ].filter((line) => line !== '');

    return sock.sendMessage(
      from,
      { text: lines.join('\n'), mentions: admins },
      { quoted: m, rawFont: true }
    );
  }
};
