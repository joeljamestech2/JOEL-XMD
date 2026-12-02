const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export default {
  command: 'broadcast',
  aliases: ['bc', 'bcgc'],
  category: 'owner',
  description: 'Broadcast a message to all groups the bot is participating in.',
  usage: 'broadcast <message>',

  async execute({ sock, m, from, text, isOwner, config, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const quotedMsg = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText =
      quotedMsg?.conversation ||
      quotedMsg?.extendedTextMessage?.text ||
      quotedMsg?.imageMessage?.caption ||
      quotedMsg?.videoMessage?.caption ||
      '';

    const messageText = text.trim() || quotedText.trim();
    if (!messageText) {
      return sock.sendMessage(
        from,
        { text: `Provide a message or reply to a message to broadcast.\nUsage: ${prefix}broadcast Maintenance starts in 10 minutes.` },
        { quoted: m }
      );
    }

    const groupsObj = await sock.groupFetchAllParticipating();
    const groupJids = Object.keys(groupsObj || {});

    if (groupJids.length === 0) {
      return sock.sendMessage(from, { text: 'No participating groups found.' }, { quoted: m });
    }

    await sock.sendMessage(
      from,
      { text: `Broadcasting to ${groupJids.length} group(s)...` },
      { quoted: m }
    );

    let sent = 0;
    let failed = 0;
    const payload = `*${config.BOT_NAME} BROADCAST*\n\n${messageText}`;

    for (const jid of groupJids) {
      try {
        await sock.sendMessage(jid, { text: payload });
        sent += 1;
      } catch {
        failed += 1;
      }
      await delay(600);
    }

    return sock.sendMessage(
      from,
      { text: `Broadcast finished.\nSent: ${sent}\nFailed: ${failed}` },
      { quoted: m }
    );
  }
};
