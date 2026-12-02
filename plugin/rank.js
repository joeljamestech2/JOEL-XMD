import fs from 'fs';
import path from 'path';

const SCORE_FILE = path.resolve(process.cwd(), 'game_scores.json');

function getTier(points) {
  if (points >= 500) return 'Grandmaster';
  if (points >= 250) return 'Master';
  if (points >= 120) return 'Veteran';
  if (points >= 40) return 'Challenger';
  return 'Rookie';
}

export default {
  command: 'rank',
  aliases: ['top'],
  category: 'games+fun',
  description: 'View your rank and the top game leaderboard.',
  usage: 'rank',

  async execute({ sock, m, from, sender }) {
    let scores = {};
    try {
      if (fs.existsSync(SCORE_FILE)) {
        scores = JSON.parse(fs.readFileSync(SCORE_FILE, 'utf8')) || {};
      }
    } catch {
      scores = {};
    }

    const sorted = Object.entries(scores)
      .map(([jid, stat]) => ({ jid, ...stat }))
      .sort((a, b) => (b.points || 0) - (a.points || 0));

    if (sorted.length === 0) {
      return sock.sendMessage(
        from,
        { text: 'No game scores recorded yet. Play .ttt, .wcg, or .connect4 to earn points!' },
        { quoted: m }
      );
    }

    const top = sorted.slice(0, 10);
    const mentions = top.map((item) => item.jid);
    const myIndex = sorted.findIndex((item) => item.jid === sender);

    const lines = ['*Top Game Leaderboard*', ''];
    top.forEach((item, i) => {
      lines.push(
        `${i + 1}. @${item.jid.split('@')[0]} — *${item.points} pts* (${item.wins}W · ${getTier(item.points)})`
      );
    });

    if (myIndex >= 0) {
      lines.push('', `Your Rank: #${myIndex + 1} of ${sorted.length}`);
    }

    return sock.sendMessage(from, { text: lines.join('\n'), mentions }, { quoted: m, rawFont: true });
  }
};
