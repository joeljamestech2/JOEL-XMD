import { updateConfigSetting } from '../library/runtimeConfig.js';

const PRESENCE_MAP = {
  typing: 'typing',
  recording: 'recording',
  online: 'online',
  alwaysonline: 'online',
  off: 'off',
  none: 'off'
};

const DIRECT_TOGGLE_COMMANDS = {
  typing: 'TYPING',
  recording: 'RECORDING',
  online: 'ONLINE',
  viewstatus: 'AUTO_STATUS_VIEW',
  statusview: 'AUTO_STATUS_VIEW',
  statusseen: 'AUTO_STATUS_SEEN',
  statusreact: 'AUTO_STATUS_REACT',
  statusreply: 'AUTO_STATUS_REPLY',
  readmessage: 'READ_MESSAGE',
  anticall: 'AUTO_REJECT_CALL',
  autoreact: 'AUTO_REACT',
  customreact: 'CUSTOM_REACT'
};

export default {
  command: 'set',
  aliases: [
    'config',
    'presence',
    'typing',
    'recording',
    'online',
    'viewstatus',
    'statusview',
    'statusseen',
    'statusreact',
    'statusreply',
    'readmessage',
    'anticall',
    'autoreact',
    'customreact'
  ],
  category: 'owner',
  description: 'Update live bot configuration settings and save them to owner_settings.json.',
  usage: 'set <key> <value> | typing on/off | recording on/off | viewstatus on/off',

  async execute({ sock, m, from, args, text, command, prefix, isOwner, config }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Only the bot owner can change settings.' }, { quoted: m });
    }

    if (command === 'presence') {
      const arg = (args[0] || '').trim().toLowerCase();
      if (!arg || !PRESENCE_MAP[arg]) {
        return sock.sendMessage(
          from,
          {
            text: [
              `Current presence: *${config.PRESENCE || 'off'}*`,
              `Usage: ${prefix}presence typing | recording | online | off`
            ].join('\n')
          },
          { quoted: m }
        );
      }

      const res = updateConfigSetting(config, 'PRESENCE', PRESENCE_MAP[arg]);
      if (!res.ok) {
        return sock.sendMessage(from, { text: res.error }, { quoted: m });
      }

      try {
        if (res.value === 'online' || res.value === 'typing' || res.value === 'recording') {
          await sock.sendPresenceUpdate('available');
        }
      } catch {
        // Ignore transient presence errors
      }

      return sock.sendMessage(
        from,
        { text: `Presence updated to *${res.value || 'off'}*.` },
        { quoted: m }
      );
    }

    if (DIRECT_TOGGLE_COMMANDS[command]) {
      const stateArg = args[0] || 'on';
      const res = updateConfigSetting(config, DIRECT_TOGGLE_COMMANDS[command], stateArg);
      if (!res.ok) {
        return sock.sendMessage(from, { text: res.error }, { quoted: m });
      }

      try {
        if (['typing', 'recording', 'online'].includes(command) && res.value !== 'off') {
          await sock.sendPresenceUpdate('available');
        }
      } catch {
        // Ignore transient presence errors
      }

      return sock.sendMessage(from, { text: `Updated: *${res.summary}*` }, { quoted: m });
    }

    if (args.length < 2) {
      return sock.sendMessage(
        from,
        {
          text: [
            `Current config:`,
            `• PRESENCE: *${config.PRESENCE || 'off'}*`,
            `• MODE: *${config.MODE}*`,
            `• AUTO_REJECT_CALL: *${config.AUTO_REJECT_CALL ? 'on' : 'off'}*`,
            `• READ_MESSAGE: *${config.READ_MESSAGE ? 'on' : 'off'}*`,
            `• AUTO_STATUS_VIEW: *${config.AUTO_STATUS_VIEW ? 'on' : 'off'}*`,
            `• AUTO_STATUS_REACT: *${config.AUTO_STATUS_REACT ? 'on' : 'off'}*`,
            `• AUTO_STATUS_REPLY: *${config.AUTO_STATUS_REPLY ? 'on' : 'off'}*`,
            `• AUTO_REACT: *${config.AUTO_REACT ? 'on' : 'off'}*`,
            `• CUSTOM_REACT: *${config.CUSTOM_REACT ? 'on' : 'off'}*`,
            ``,
            `Examples:`,
            `${prefix}typing on`,
            `${prefix}recording on`,
            `${prefix}viewstatus on`,
            `${prefix}set custom_react_emojis ❤️,🔥,😂`
          ].join('\n')
        },
        { quoted: m }
      );
    }

    const firstLower = args[0].toLowerCase();
    const secondLower = (args[1] || '').toLowerCase();
    const isTwoWordKey =
      (firstLower === 'view' && secondLower === 'status') ||
      (firstLower === 'auto' && ['status', 'react', 'read', 'call'].includes(secondLower));

    const keyArg = isTwoWordKey ? `${args[0]}_${args[1]}` : args[0];
    const valueArg = isTwoWordKey ? args.slice(2).join(' ') : args.slice(1).join(' ');

    if (!valueArg) {
      return sock.sendMessage(
        from,
        { text: `Provide a value for *${keyArg}* (for example: *on* or *off*).` },
        { quoted: m }
      );
    }

    const res = updateConfigSetting(config, keyArg, valueArg);
    if (!res.ok) {
      return sock.sendMessage(from, { text: res.error }, { quoted: m });
    }

    return sock.sendMessage(from, { text: `Updated: *${res.summary}*` }, { quoted: m });
  }
};
