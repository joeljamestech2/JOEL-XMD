export default {
  command: 'instastalk',
  aliases: ['igstalk', 'igprofile'],
  category: 'stalker tools',
  description: 'Fetch public Instagram profile stats, bio, and profile picture.',
  usage: 'instastalk <username>',

  async execute({ sock, m, from, text, prefix }) {
    const username = text.trim().replace(/^@/, '');
    if (!username) {
      return sock.sendMessage(
        from,
        { text: `Provide an Instagram username.\nUsage: ${prefix}instastalk instagram` },
        { quoted: m }
      );
    }

    try {
      let profile = null;

      // Primary: Instagram Web Profile API
      const igRes = await fetch(
        `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
        {
          headers: {
            'X-IG-App-ID': '936619743392459',
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
            Accept: 'application/json'
          }
        }
      ).catch(() => null);

      if (igRes?.ok) {
        const igJson = await igRes.json().catch(() => null);
        const user = igJson?.data?.user;
        if (user) {
          profile = {
            username: user.username,
            fullName: user.full_name || user.username,
            bio: user.biography || 'No bio',
            followers: user.edge_followed_by?.count ?? 'N/A',
            following: user.edge_follow?.count ?? 'N/A',
            posts: user.edge_owner_to_timeline_media?.count ?? 'N/A',
            verified: user.is_verified ? 'Yes' : 'No',
            isPrivate: user.is_private ? 'Yes' : 'No',
            avatar: user.profile_pic_url_hd || user.profile_pic_url || ''
          };
        }
      }

      // Fallback: Public Instagram web meta tags
      if (!profile) {
        const pageRes = await fetch(`https://www.instagram.com/${encodeURIComponent(username)}/`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)'
          }
        }).catch(() => null);

        if (pageRes?.ok) {
          const html = await pageRes.text();
          const descMatch = html.match(/<meta[^>]+(?:name|property)="(?:description|og:description)"[^>]+content="([^"]+)"/i);
          const titleMatch = html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i);
          const imgMatch = html.match(/<meta[^>]+property="og:image"[^>]+content="([^"]+)"/i);

          if (descMatch?.[1]) {
            profile = {
              username,
              fullName: titleMatch?.[1]?.split('(')[0]?.trim() || username,
              bio: descMatch[1],
              followers: 'See summary',
              following: 'See summary',
              posts: 'See summary',
              verified: 'N/A',
              isPrivate: 'N/A',
              avatar: imgMatch?.[1]?.replace(/&amp;/g, '&') || ''
            };
          }
        }
      }

      if (!profile) {
        return sock.sendMessage(
          from,
          { text: `Could not retrieve Instagram profile "@${username}" (account may not exist or Instagram rate-limited this server IP).` },
          { quoted: m }
        );
      }

      const caption = [
        `*Instagram Profile: @${profile.username}*`,
        `Name: ${profile.fullName}`,
        `Followers: ${typeof profile.followers === 'number' ? profile.followers.toLocaleString() : profile.followers}`,
        `Following: ${typeof profile.following === 'number' ? profile.following.toLocaleString() : profile.following}`,
        `Posts: ${typeof profile.posts === 'number' ? profile.posts.toLocaleString() : profile.posts}`,
        `Verified: ${profile.verified} | Private: ${profile.isPrivate}`,
        `Bio: ${profile.bio}`,
        `URL: https://instagram.com/${profile.username}`
      ].join('\n');

      if (profile.avatar) {
        try {
          const imgRes = await fetch(profile.avatar);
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
        { text: `Instagram stalk failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
