import { isFlagEnabled } from './statusAutomation.js';

const PUBLIC_REACT_EMOJIS = [
  '🌼', '❤️', '💐', '🔥', '🏵️', '❄️', '🧊', '🐳', '💥', '🥀', '❤‍🔥', '🥹', '😩', '🫣',
  '🤭', '👻', '👾', '🫶', '😻', '🙌', '🫂', '🫀', '👩‍🦰', '🧑‍🦰', '👩‍⚕️', '🧑‍⚕️', '🧕',
  '👩‍🏫', '👨‍💻', '👰‍♀', '🦹🏻‍♀️', '🧟‍♀️', '🧟', '🧞‍♀️', '🧞', '🙅‍♀️', '💁‍♂️', '💁‍♀️', '🙆‍♀️',
  '🙋‍♀️', '🤷', '🤷‍♀️', '🤦', '🤦‍♀️', '💇‍♀️', '💇', '💃', '🚶‍♀️', '🚶', '🧶', '🧤', '👑',
  '💍', '👝', '💼', '🎒', '🥽', '🐻', '🐼', '🐭', '🐣', '🪿', '🦆', '🦊', '🦋', '🦄',
  '🪼', '🐋', '🐳', '🦈', '🐍', '🕊️', '🦦', '🦚', '🌱', '🍃', '🎍', '🌿', '☘️', '🍀',
  '🍁', '🪺', '🍄', '🍄‍🟫', '🪸', '🪨', '🌺', '🪷', '🪻', '🥀', '🌹', '🌷', '💐', '🌾',
  '🌸', '🌼', '🌻', '🌝', '🌚', '🌕', '🌎', '💫', '🔥', '☃️', '❄️', '🌨️', '🫧', '🍟',
  '🍫', '🧃', '🧊', '🪀', '🤿', '🏆', '🥇', '🥈', '🥉', '🎗️', '🤹', '🤹‍♀️', '🎧', '🎤',
  '🥁', '🧩', '🎯', '🚀', '🚁', '🗿', '🎙️', '⌛', '⏳', '💸', '💎', '⚙️', '⛓️', '🔪',
  '🧸', '🎀', '🪄', '🎈', '🎁', '🎉', '🏮', '🪩', '📩', '💌', '📤', '📦', '📊', '📈',
  '📑', '📉', '📂', '🔖', '🧷', '📌', '📝', '🔏', '🔐', '🩷', '❤️', '🧡', '💛', '💚',
  '🩵', '💙', '💜', '🖤', '🩶', '🤍', '🤎', '❤‍🔥', '❤‍🩹', '💗', '💖', '💘', '💝', '❌',
  '✅', '🔰', '〽️', '🌐', '🌀', '⤴️', '⤵️', '🔴', '🟢', '🟡', '🟠', '🔵', '🟣', '⚫',
  '⚪', '🟤', '🔇', '🔊', '📢', '🔕', '♥️', '🕐', '🚩'
];

const reactedMessages = new Set();

function rememberReacted(msgId) {
  if (!msgId) return;
  reactedMessages.add(msgId);
  if (reactedMessages.size > 5000) {
    const firstKey = reactedMessages.values().next().value;
    if (firstKey !== undefined) {
      reactedMessages.delete(firstKey);
    }
  }
}

export async function applyMessageReact(sock, m, from, config) {
  if (!from || from.endsWith('@broadcast')) return;

  const isReactionMessage = Boolean(m?.message?.reactionMessage);
  const msgId = m?.key?.id;
  const isReact = isReactionMessage || (msgId ? reactedMessages.has(msgId) : false);
  if (isReact) return;

  const autoReactEnabled = isFlagEnabled(process.env.AUTO_REACT, config.AUTO_REACT, false);
  const customReactEnabled = isFlagEnabled(process.env.CUSTOM_REACT, config.CUSTOM_REACT, false);

  try {
    if (autoReactEnabled) {
      const randomReaction =
        PUBLIC_REACT_EMOJIS[Math.floor(Math.random() * PUBLIC_REACT_EMOJIS.length)];
      await sock.sendMessage(from, {
        react: { text: randomReaction, key: m.key }
      });
      rememberReacted(msgId);
    } else if (customReactEnabled) {
      const rawCustom = String(
        process.env.CUSTOM_REACT_EMOJIS || config.CUSTOM_REACT_EMOJIS || '🥲,😂,👍🏻,🙂,😔'
      );
      const customList = rawCustom
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);

      if (customList.length > 0) {
        const randomReaction =
          customList[Math.floor(Math.random() * customList.length)];
        await sock.sendMessage(from, {
          react: { text: randomReaction, key: m.key }
        });
        rememberReacted(msgId);
      }
    }
  } catch (err) {
    console.error('[AUTO/CUSTOM REACT ERROR]', err);
  }
  }
