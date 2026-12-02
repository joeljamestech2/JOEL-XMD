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

export default {
  command: 'withdraw',
  aliases: ['with', 'wd'],
  category: 'economy',
  description: 'Withdraw coins from your bank account into your wallet.',
  usage: 'withdraw <amount|all>',

  async execute({ sock, m, from, sender, args, prefix }) {
    const data = loadEco();
    const key = (m?.key?.participantAlt || m?.key?.remoteJidAlt || sender || '').split(':')[0].split('@')[0] || 'unknown';
    if (!data[key]) {
      data[key] = { wallet: 500, bank: 0, streak: 0, lastDaily: 0, lastEarn: 0, items: [], name: m.pushName || key };
    }

    const user = data[key];
    user.name = m.pushName || user.name || key;
    const raw = (args[0] || '').toLowerCase();

    if (!raw) {
      return sock.sendMessage(
        from,
        { text: `Specify an amount or "all".\nUsage: ${prefix}withdraw 500` },
        { quoted: m }
      );
    }

    const amount = raw === 'all' ? (user.bank || 0) : Math.floor(Number(raw));
    if (!Number.isFinite(amount) || amount <= 0) {
      return sock.sendMessage(from, { text: 'Enter a valid positive amount to withdraw.' }, { quoted: m });
    }

    if ((user.bank || 0) < amount) {
      return sock.sendMessage(
        from,
        { text: `Insufficient bank balance ($${(user.bank || 0).toLocaleString()}).` },
        { quoted: m, rawFont: true }
      );
    }

    user.bank -= amount;
    user.wallet = (user.wallet || 0) + amount;
    saveEco(data);

    return sock.sendMessage(
      from,
      {
        text: `Withdrew *$${amount.toLocaleString()}* to wallet.\nWallet: $${user.wallet.toLocaleString()}\nBank: $${user.bank.toLocaleString()}`
      },
      { quoted: m, rawFont: true }
    );
  }
};
