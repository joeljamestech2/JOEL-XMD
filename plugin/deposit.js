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
  command: 'deposit',
  aliases: ['dep'],
  category: 'economy',
  description: 'Deposit coins from your wallet into your bank account.',
  usage: 'deposit <amount|all>',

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
        { text: `Specify an amount or "all".\nUsage: ${prefix}deposit 500` },
        { quoted: m }
      );
    }

    const amount = raw === 'all' ? (user.wallet || 0) : Math.floor(Number(raw));
    if (!Number.isFinite(amount) || amount <= 0) {
      return sock.sendMessage(from, { text: 'Enter a valid positive amount to deposit.' }, { quoted: m });
    }

    if ((user.wallet || 0) < amount) {
      return sock.sendMessage(
        from,
        { text: `Insufficient wallet balance ($${(user.wallet || 0).toLocaleString()}).` },
        { quoted: m, rawFont: true }
      );
    }

    user.wallet -= amount;
    user.bank = (user.bank || 0) + amount;
    saveEco(data);

    return sock.sendMessage(
      from,
      {
        text: `Deposited *$${amount.toLocaleString()}* to bank.\nWallet: $${user.wallet.toLocaleString()}\nBank: $${user.bank.toLocaleString()}`
      },
      { quoted: m, rawFont: true }
    );
  }
};
