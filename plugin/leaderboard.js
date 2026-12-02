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

export default {
  command: 'leaderboard',
  aliases: ['lb', 'rich', 'richest'],
  category: 'economy',
  description: 'View the top 10 richest players by total wallet and bank balance.',
  usage: 'leaderboard',

  async execute({ sock, m, from }) {
    const data = loadEco();
    const entries = Object.entries(data)
      .map(([key, user]) => ({
        key,
        name: user?.name || `+${key}`,
        wallet: user?.wallet || 0,
        bank: user?.bank || 0,
        total: (user?.wallet || 0) + (user?.bank || 0)
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    if (entries.length === 0) {
      return sock.sendMessage(from, { text: 'No economy players recorded yet. Use .daily or .earn to start!' }, { quoted: m });
    }

    const lines = ['*JOEL-XMD Economy Leaderboard*', ''];
    entries.forEach((p, idx) => {
      const medal = idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `${idx + 1}.`;
      lines.push(`${medal} *${p.name}* — $${p.total.toLocaleString()} (Wallet: $${p.wallet.toLocaleString()} | Bank: $${p.bank.toLocaleString()})`);
    });

    return sock.sendMessage(from, { text: lines.join('\n') }, { quoted: m, rawFont: true });
  }
};
