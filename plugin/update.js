import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import path from 'path';

const execFileAsync = promisify(execFile);

function extractRepoSlug(repoUrl) {
  const match = (repoUrl || '').match(/github\.com\/([^/]+\/[^/.]+)/i);
  return match ? match[1] : 'joeljamestech2/JOEL-XMD';
}

export default {
  command: 'update',
  aliases: ['gitpull', 'syncbot'],
  category: 'owner',
  description: 'Check repository updates, pull git changes if available, and hot-reload plugins.',
  usage: 'update',

  async execute({ sock, m, from, isOwner, config, reloadPlugins, plugins }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const hasGit = fs.existsSync(path.resolve(process.cwd(), '.git'));

    try {
      if (hasGit) {
        await execFileAsync('git', ['fetch', '--all'], { timeout: 20000 });
        const { stdout: pullOut } = await execFileAsync('git', ['pull', '--rebase'], { timeout: 25000 });
        if (typeof reloadPlugins === 'function') await reloadPlugins();
        return sock.sendMessage(
          from,
          {
            text: `*${config.BOT_NAME} Update*\n\n${(pullOut || 'Already up to date.').trim()}\nPlugins loaded: ${plugins.size}`
          },
          { quoted: m, rawFont: true }
        );
      }

      const slug = extractRepoSlug(config.REPO_URL);
      const res = await fetch(`https://api.github.com/repos/${slug}/commits/main`, {
        headers: { 'User-Agent': 'JOEL-XMD/1.0', Accept: 'application/vnd.github+json' },
        signal: AbortSignal.timeout(15000)
      });
      if (!res.ok) throw new Error(`GitHub API HTTP ${res.status}`);

      const commit = await res.json();
      if (typeof reloadPlugins === 'function') await reloadPlugins();

      const shortSha = (commit.sha || '').slice(0, 7);
      const msg = commit.commit?.message?.split('\n')[0] || 'N/A';
      const date = commit.commit?.author?.date || '';

      return sock.sendMessage(
        from,
        {
          text: [
            `*${config.BOT_NAME} Update Check*`,
            `Repo: ${config.REPO_URL}`,
            `Latest Commit: ${shortSha}`,
            `Message: ${msg}`,
            date ? `Date: ${date}` : '',
            `Plugins Reloaded: ${plugins.size}`
          ]
            .filter(Boolean)
            .join('\n')
        },
        { quoted: m, rawFont: true }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Update check failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
