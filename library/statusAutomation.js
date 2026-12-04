const STATUS_REACT_EMOJIS = [
  '❤️', '💸', '😇', '🍂', '💥', '💯', '🔥', '💫', '💎', '💗',
  '🤍', '🖤', '👀', '🙌', '🙆', '🚩', '🥰', '💐', '😎', '🤎',
  '✅', '🫀', '🧡', '😁', '😄', '🌸', '🕊️', '🌷', '⛅', '🌟',
  '🗿', '💜', '💙', '🌝', '💚'
];

export function isFlagEnabled(envVal, cfgVal, fallback = false) {
  const val = envVal ?? cfgVal ?? fallback;
  if (typeof val === 'boolean') return val;
  return ['true', '1', 'yes', 'on'].includes(String(val).trim().toLowerCase());
}

export async function markReadIfEnabled(sock, m, config) {
  const readMessageEnabled = isFlagEnabled(process.env.READ_MESSAGE, config.READ_MESSAGE, false);
  if (!readMessageEnabled || !m?.key || m.key.remoteJid === 'status@broadcast' || m.key.fromMe) {
    return;
  }

  try {
    await sock.readMessages([m.key]);
  } catch (err) {
    console.error('[READ MESSAGE ERROR]', err);
  }
}

export async function handleStatusAutomation(sock, m, config) {
  if (!m?.key || m.key.remoteJid !== 'status@broadcast') return false;

  const autoStatusSeenEnabled = isFlagEnabled(
    process.env.AUTO_STATUS_SEEN,
    config.AUTO_STATUS_SEEN ?? config.AUTO_STATUS_VIEW,
    false
  );
  const autoStatusReactEnabled = isFlagEnabled(
    process.env.AUTO_STATUS_REACT,
    config.AUTO_STATUS_REACT,
    false
  );
  const autoStatusReplyEnabled = isFlagEnabled(
    process.env.AUTO_STATUS_REPLY,
    config.AUTO_STATUS_REPLY,
    false
  );

  try {
    if (autoStatusSeenEnabled) {
      await sock.readMessages([m.key]);
    }

    if (autoStatusReactEnabled) {
      const botJid = sock.user?.id
        ? sock.user.id.split(':')[0] + '@s.whatsapp.net'
        : null;
      const customEmoji = String(
        process.env.AUTO_STATUS_REACT_EMOJI || config.AUTO_STATUS_REACT_EMOJI || ''
      ).trim();
      const reactEmoji =
        customEmoji || STATUS_REACT_EMOJIS[Math.floor(Math.random() * STATUS_REACT_EMOJIS.length)];
      const statusSender = m.key.participant || m.participant;
      const statusJidList = [statusSender, botJid].filter(Boolean);

      await sock.sendMessage(
        'status@broadcast',
        {
          react: {
            text: reactEmoji,
            key: m.key
          }
        },
        {
          statusJidList
        }
      );
    }

    const statusUser = m.key.participant || m.participant;
    if (autoStatusReplyEnabled && statusUser) {
      const replyText = String(
        process.env.AUTO_STATUS_MSG || config.AUTO_STATUS_MSG || 'Status viewed!'
      );
      await sock.sendMessage(
        statusUser,
        { text: replyText, react: { text: '💜', key: m.key } },
        { quoted: m }
      );
    }
  } catch (err) {
    console.error('[AUTO STATUS ERROR]', err);
  }

  return true;
    }
