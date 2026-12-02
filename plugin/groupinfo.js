import fs from 'fs';
import path from 'path';

const SETTINGS_FILE = path.resolve(process.cwd(), 'group_settings.json');

function getGroupSettings(groupJid) {
  try {
    if (!fs.existsSync(SETTINGS_FILE)) return {};
    const all = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8')) || {};
    return all[groupJid] || {};
  } catch {
    return {};
  }
}

export default {
  command: 'groupinfo',
  aliases: ['gcinfo', 'infogc'],
  category: 'group',
  description: 'View full details, admins, and active bot protections for the current group.',
  usage: 'groupinfo',

  async execute({ sock, m, from, isGroup }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const admins = meta.participants.filter((p) => p.admin === 'admin' || p.admin === 'superadmin');
    const created = meta.creation
      ? new Date(meta.creation * 1000).toISOString().split('T')[0]
      : 'Unknown';
    const gs = getGroupSettings(from);

    const caption = [
      `*${meta.subject}*`,
      `JID: ${meta.id}`,
      `Members: ${meta.participants.length}`,
      `Admins: ${admins.length}`,
      `Created: ${created}`,
      `Chat Mode: ${meta.announce ? 'Admins Only' : 'Open'}`,
      `Info Edit: ${meta.restrict ? 'Admins Only' : 'All Members'}`,
      '',
      '*Bot Protections*',
      `Welcome: ${gs.welcome ? 'ON' : 'OFF'}`,
      `Antilink: ${gs.antilink ? gs.antilink.toUpperCase() : 'OFF'}`,
      `Antisticker: ${gs.antisticker ? gs.antisticker.toUpperCase() : 'OFF'}`,
      `Antibot: ${gs.antibot ? 'ON' : 'OFF'}`,
      `Antileft: ${gs.antileft ? 'ON' : 'OFF'}`,
      '',
      `Description:\n${meta.desc || 'No description'}`
    ].join('\n');

    try {
      const ppUrl = await sock.profilePictureUrl(from, 'image');
      if (ppUrl) {
        const res = await fetch(ppUrl);
        if (res.ok) {
          const buffer = Buffer.from(await res.arrayBuffer());
          return sock.sendMessage(from, { image: buffer, caption }, { quoted: m, rawFont: true });
        }
      }
    } catch {
      // Fallback to text if no group icon
    }

    return sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
  }
};
