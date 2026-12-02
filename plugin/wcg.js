import fs from 'fs';
import path from 'path';

const WCG_FILE = path.resolve(process.cwd(), 'games_wcg.json');
const SCORE_FILE = path.resolve(process.cwd(), 'game_scores.json');

const STARTER_WORDS = [
  'apple', 'planet', 'ocean', 'tiger', 'music', 'forest', 'rocket',
  'shadow', 'garden', 'dragon', 'bridge', 'camera', 'silver', 'window'
];

function loadWcg() {
  try {
    if (!fs.existsSync(WCG_FILE)) return {};
    return JSON.parse(fs.readFileSync(WCG_FILE, 'utf8')) || {};
  } catch {
    return {};
  }
}

function saveWcg(data) {
  fs.writeFileSync(WCG_FILE, JSON.stringify(data, null, 2), 'utf8');
}

function addWcgPoints(jid, pts) {
  let scores = {};
  try {
    if (fs.existsSync(SCORE_FILE)) {
      scores = JSON.parse(fs.readFileSync(SCORE_FILE, 'utf8')) || {};
    }
  } catch {
    scores = {};
  }
  const entry = scores[jid] || { wins: 0, losses: 0, draws: 0, points: 0, games: 0 };
  entry.points += pts;
  entry.games += 1;
  if (pts >= 10) entry.wins += 1;
  scores[jid] = entry;
  fs.writeFileSync(SCORE_FILE, JSON.stringify(scores, null, 2), 'utf8');
}

async function isEnglishWord(word) {
  try {
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(word)}`);
    if (res.status === 404) return false;
    return res.ok;
  } catch {
    return /^[a-z]{2,20}$/.test(word);
  }
}

export default {
  command: 'wcg',
  aliases: ['wordchain'],
  category: 'games+fun',
  description: 'Play Word Chain Game: reply with a word starting with the previous word last letter.',
  usage: 'wcg [start | <word>]',

  async execute({ sock, m, from, sender, args, prefix }) {
    const games = loadWcg();
    const input = (args[0] || '').toLowerCase().replace(/[^a-z]/g, '');

    if (!games[from] || input === 'start') {
      const starter = STARTER_WORDS[Math.floor(Math.random() * STARTER_WORDS.length)];
      games[from] = {
        currentWord: starter,
        used: [starter],
        lastPlayer: '',
        streak: 0
      };
      saveWcg(games);

      return sock.sendMessage(
        from,
        {
          text: [
            '*Word Chain Game Started!*',
            `Starting word: *${starter.toUpperCase()}*`,
            `Next word must start with: *${starter.slice(-1).toUpperCase()}*`,
            '',
            `Play with: ${prefix}wcg <word>`
          ].join('\n')
        },
        { quoted: m }
      );
    }

    const game = games[from];
    if (!input) {
      return sock.sendMessage(
        from,
        {
          text: [
            '*Word Chain Status*',
            `Current word: *${game.currentWord.toUpperCase()}*`,
            `Required letter: *${game.currentWord.slice(-1).toUpperCase()}*`,
            `Chain length: ${game.used.length}`,
            `Play: ${prefix}wcg <word>`
          ].join('\n')
        },
        { quoted: m }
      );
    }

    if (input.length < 2) {
      return sock.sendMessage(from, { text: 'Word must be at least 2 letters long.' }, { quoted: m });
    }

    const requiredChar = game.currentWord.slice(-1);
    if (input[0] !== requiredChar) {
      return sock.sendMessage(
        from,
        { text: `Invalid! Your word must start with *${requiredChar.toUpperCase()}* (from "${game.currentWord}").` },
        { quoted: m }
      );
    }

    if (game.used.includes(input)) {
      return sock.sendMessage(
        from,
        { text: `"${input}" was already used in this round. Pick another word starting with *${requiredChar.toUpperCase()}*.` },
        { quoted: m }
      );
    }

    const valid = await isEnglishWord(input);
    if (!valid) {
      return sock.sendMessage(
        from,
        { text: `"${input}" was not recognized as a valid English word.` },
        { quoted: m }
      );
    }

    game.currentWord = input;
    game.used.push(input);
    game.lastPlayer = sender;
    game.streak += 1;
    saveWcg(games);
    addWcgPoints(sender, 10);

    return sock.sendMessage(
      from,
      {
        text: [
          `Accepted! *${input.toUpperCase()}* (+10 pts to @${sender.split('@')[0]})`,
          `Chain: ${game.used.length} words`,
          `Next letter: *${input.slice(-1).toUpperCase()}*`,
          `Play: ${prefix}wcg <word>`
        ].join('\n'),
        mentions: [sender]
      },
      { quoted: m, rawFont: true }
    );
  }
};
