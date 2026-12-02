export default {
  command: 'jid',
  aliases: ['id', 'getjid'],
  category: 'owner',
  description: 'Inspect the current chat JID, sender JID, and quoted user JID.',
  usage: 'jid',

  async execute({ sock, m, from, sender, isOwner }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const quotedParticipant =
      m.message?.extendedTextMessage?.contextInfo?.participant || '';

    const lines = [
      `Chat JID: ${from}`,
      `Sender JID: ${sender}`
    ];

    if (quotedParticipant) {
      lines.push(`Quoted JID: ${quotedParticipant}`);
    }

    return sock.sendMessage(
      from,
      { text: lines.join('\n') },
      { quoted: m, rawFont: true }
    );
  }
};
