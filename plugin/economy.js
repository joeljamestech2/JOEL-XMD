import fs from 'fs';
import path from 'path';

const ECO_FILE = path.resolve(process.cwd(), 'economy.json');

function loadEco() {
  try {
    if (!fs.existsSync(ECO_FILE)) return {};
    return JSON.parse(fs.readFileSync(ECO_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveEco(data) {
  fs.writeFileSync(ECO_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function getUserKey(sender, m) {
  const raw = m?.key?.participantAlt || m?.key?.remoteJidAlt || sender || '';
  return raw.split(':')[0].split('@')[0] || 'unknown';
}

export default {
  command: 'economy',
  aliases: ['eco', 'ecohelp'],
  category: 'economy',
  description: 'View your virtual economy profile and all economy commands.',
  usage: 'economy',

  async execute({ sock, m, from, sender, prefix }) {
    const data = loadEco();
    const key = getUserKey(sender, m);
    if (!data[key]) {
      data[key] = {
        wallet: 500,
        bank: 0,
        streak: 0,
        lastDaily: 0,
        lastEarn: 0,
        items: [],
        name: m.pushName || key
      };
      saveEco(data);
    }

    const user = data[key];
    const total = (user.wallet || 0) + (user.bank || 0);
    const itemsText = Array.isArray(user.items) && user.items.length > 0 ? user.items.join(', ') : 'None';

    const msg = [
      `*JOEL-XMD Economy Profile*`,
      `Player: ${m.pushName || user.name || key}`,
      `Wallet: $${(user.wallet || 0).toLocaleString()}`,
      `Bank: $${(user.bank || 0).toLocaleString()}`,
      `Net Worth: $${total.toLocaleString()}`,
      `Inventory: ${itemsText}`,
      '',
      `*Commands:*`,
      `• ${prefix}balance — Check wallet & bank`,
      `• ${prefix}daily — Claim daily reward`,
      `• ${prefix}earn — Work/mine to earn coins`,
      `• ${prefix}deposit <amt|all> — Save to bank`,
      `• ${prefix}withdraw <amt|all> — Take from bank`,
      `• ${prefix}spend [item] — Buy items or spend`,
      `• ${prefix}transfer <amt> @user — Pay someone`,
      `• ${prefix}leaderboard — View richest players`
    ].join('\n');

    return sock.sendMessage(from, { text: msg }, { quoted: m, rawFont: true });
  }
};
