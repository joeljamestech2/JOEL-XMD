export default {
  command: 'githubstalk',
  aliases: ['ghstalk', 'ghuser'],
  category: 'stalker tools',
  description: 'Fetch a GitHub user profile, repository count, followers, and bio.',
  usage: 'githubstalk <username>',

  async execute({ sock, m, from, text, prefix }) {
    const username = text.trim().replace(/^@/, '');
    if (!username) {
      return sock.sendMessage(
        from,
        { text: `Provide a GitHub username.\nUsage: ${prefix}githubstalk joeljamestech2` },
        { quoted: m }
      );
    }

    try {
      const res = await fetch(`https://api.github.com/users/${encodeURIComponent(username)}`, {
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': 'JOEL-XMD-Bot'
        }
      });

      if (res.status === 404) {
        return sock.sendMessage(from, { text: `GitHub user "${username}" not found.` }, { quoted: m });
      }
      if (!res.ok) throw new Error(`GitHub HTTP ${res.status}`);

      const user = await res.json();
      const joined = user.created_at ? user.created_at.split('T')[0] : 'N/A';

      const caption = [
        `*GitHub Profile: ${user.login}*`,
        user.name ? `Name: ${user.name}` : '',
        `Bio: ${user.bio || 'No bio'}`,
        user.company ? `Company: ${user.company}` : '',
        user.location ? `Location: ${user.location}` : '',
        user.blog ? `Website: ${user.blog}` : '',
        `Public Repos: ${user.public_repos ?? 0}`,
        `Public Gists: ${user.public_gists ?? 0}`,
        `Followers: ${Number(user.followers || 0).toLocaleString()}`,
        `Following: ${Number(user.following || 0).toLocaleString()}`,
        `Joined: ${joined}`,
        `URL: ${user.html_url}`
      ]
        .filter(Boolean)
        .join('\n');

      if (user.avatar_url) {
        try {
          const imgRes = await fetch(user.avatar_url);
          if (imgRes.ok) {
            const buffer = Buffer.from(await imgRes.arrayBuffer());
            return sock.sendMessage(from, { image: buffer, caption }, { quoted: m, rawFont: true });
          }
        } catch {
          // Fallback to text
        }
      }

      return sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `GitHub stalk failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
