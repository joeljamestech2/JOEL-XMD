import fs from 'fs';
import path from 'path';

const SCORE_FILE = path.resolve(process.cwd(), 'game_scores.json');

function resolveTarget(m, sender) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant;
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) return ctx.mentionedJid[0];
  return sender;
}

function getTier(points) {
  if (points >= 500) return 'Grandmaster';
  if (points >= 250) return 'Master';
  if (points >= 120) return 'Veteran';
  if (points >= 40) return 'Challenger';
  return 'Rookie';
}

export default {
  command: 'score',
  aliases: ['points', 'stats'],
  category: 'games+fun',
  description: 'View your game score, wins, draws, and tier.',
  usage: 'score [@user|reply]',

  async execute({ sock, m, from, sender, prefix }) {
    let scores = {};
    try {
      if (fs.existsSync(SCORE_FILE)) {
        scores = JSON.parse(fs.readFileSync(SCORE_FILE, 'utf8')) || {};
      }
    } catch {
      scores = {};
    }

    const target = resolveTarget(m, sender);
    const stat = scores[target] || { wins: 0, losses: 0, draws: 0, points: 0, games: 0 };

    const text = [
      '*Game Scoreboard*',
      `Player: @${target.split('@')[0]}`,
      `Tier: ${getTier(stat.points)}`,
      `Points: ${stat.points}`,
      `Wins: ${stat.wins}`,
      `Draws: ${stat.draws}`,
      `Losses: ${stat.losses}`,
      `Games Played: ${stat.games}`,
      '',
      `Leaderboard: ${prefix}rank`
    ].join('\n');

    return sock.sendMessage(from, { text, mentions: [target] }, { quoted: m, rawFont: true });
  }
};
