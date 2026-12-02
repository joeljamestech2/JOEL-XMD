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

function resolveRecipient(m, args) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant.split(':')[0].split('@')[0];
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) {
    return ctx.mentionedJid[0].split(':')[0].split('@')[0];
  }
  const phoneArg = args.find((a) => a.replace(/\D/g, '').length >= 7);
  return phoneArg ? phoneArg.replace(/\D/g, '') : '';
}

export default {
  command: 'transfer',
  aliases: ['pay', 'give'],
  category: 'economy',
  description: 'Transfer coins from your wallet to another user.',
  usage: 'transfer <amount> <@user|reply|number>',

  async execute({ sock, m, from, sender, args, prefix }) {
    const senderKey = (m?.key?.participantAlt || m?.key?.remoteJidAlt || sender || '').split(':')[0].split('@')[0] || 'unknown';
    const recipientKey = resolveRecipient(m, args);
    const amountArg = args.find((a) => /^\d+$/.test(a) && a.length < 7);
    const amount = amountArg ? Math.floor(Number(amountArg)) : 0;

    if (!recipientKey || !amount || amount <= 0) {
      return sock.sendMessage(
        from,
        { text: `Provide an amount and mention/reply/number.\nUsage: ${prefix}transfer 250 @user` },
        { quoted: m }
      );
    }

    if (recipientKey === senderKey) {
      return sock.sendMessage(from, { text: 'You cannot transfer coins to yourself.' }, { quoted: m });
    }

    const data = loadEco();
    if (!data[senderKey]) {
      data[senderKey] = { wallet: 500, bank: 0, streak: 0, lastDaily: 0, lastEarn: 0, items: [], name: m.pushName || senderKey };
    }
    if (!data[recipientKey]) {
      data[recipientKey] = { wallet: 500, bank: 0, streak: 0, lastDaily: 0, lastEarn: 0, items: [], name: `+${recipientKey}` };
    }

    const payer = data[senderKey];
    payer.name = m.pushName || payer.name || senderKey;
    if ((payer.wallet || 0) < amount) {
      return sock.sendMessage(
        from,
        { text: `Insufficient wallet balance ($${(payer.wallet || 0).toLocaleString()}).` },
        { quoted: m, rawFont: true }
      );
    }

    payer.wallet -= amount;
    data[recipientKey].wallet = (data[recipientKey].wallet || 0) + amount;
    saveEco(data);

    return sock.sendMessage(
      from,
      {
        text: `Transferred *$${amount.toLocaleString()}* to @${recipientKey}.\nYour Wallet: $${payer.wallet.toLocaleString()}`,
        mentions: [`${recipientKey}@s.whatsapp.net`]
      },
      { quoted: m, rawFont: true }
    );
  }
};
