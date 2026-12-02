function parseTikTokFromHtml(html, fallbackHandle) {
  const match = html.match(
    /<script[^>]+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/
  );
  if (!match) return null;

  try {
    const json = JSON.parse(match[1]);
    const userDetail = json?.__DEFAULT_SCOPE__?.['webapp.user-detail']?.userInfo;
    if (!userDetail?.user) return null;

    return {
      handle: userDetail.user.uniqueId || fallbackHandle,
      nickname: userDetail.user.nickname || fallbackHandle,
      bio: userDetail.user.signature || 'No bio',
      verified: Boolean(userDetail.user.verified),
      privateAccount: Boolean(userDetail.user.privateAccount),
      avatar: userDetail.user.avatarLarger || userDetail.user.avatarMedium || '',
      followers: userDetail.stats?.followerCount ?? 0,
      following: userDetail.stats?.followingCount ?? 0,
      likes: userDetail.stats?.heartCount ?? 0,
      videos: userDetail.stats?.videoCount ?? 0
    };
  } catch {
    return null;
  }
}

export default {
  command: 'tiktokstalk',
  aliases: ['ttstalk', 'tiktokprofile'],
  category: 'stalker tools',
  description: 'Fetch TikTok user profile stats, bio, and avatar.',
  usage: 'tiktokstalk <username>',

  async execute({ sock, m, from, text, prefix }) {
    const username = text.trim().replace(/^@/, '');
    if (!username) {
      return sock.sendMessage(
        from,
        { text: `Provide a TikTok username.\nUsage: ${prefix}tiktokstalk tiktok` },
        { quoted: m }
      );
    }

    try {
      let profile = null;

      // Primary: Siputzx TikTok Stalk API
      const apiRes = await fetch(
        `https://api.siputzx.my.id/api/stalk/tiktok?username=${encodeURIComponent(username)}`
      ).catch(() => null);

      if (apiRes?.ok) {
        const json = await apiRes.json().catch(() => null);
        if (json?.status && json?.data?.user) {
          const u = json.data.user;
          const s = json.data.stats || {};
          profile = {
            handle: u.uniqueId || json.data.handle || username,
            nickname: u.nickname || username,
            bio: u.signature || 'No bio',
            verified: Boolean(u.verified),
            privateAccount: Boolean(u.privateAccount),
            avatar: u.avatarLarger || u.avatarMedium || '',
            followers: s.followerCount ?? 0,
            following: s.followingCount ?? 0,
            likes: s.heartCount ?? 0,
            videos: s.videoCount ?? 0
          };
        }
      }

      // Fallback: Direct TikTok profile hydration JSON
      if (!profile) {
        const htmlRes = await fetch(`https://www.tiktok.com/@${encodeURIComponent(username)}`, {
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
          }
        }).catch(() => null);
        if (htmlRes?.ok) {
          profile = parseTikTokFromHtml(await htmlRes.text(), username);
        }
      }

      if (!profile) {
        return sock.sendMessage(
          from,
          { text: `TikTok user "@${username}" not found.` },
          { quoted: m }
        );
      }

      const caption = [
        `*TikTok Profile: @${profile.handle}*`,
        `Name: ${profile.nickname}`,
        `Verified: ${profile.verified ? 'Yes' : 'No'} | Private: ${profile.privateAccount ? 'Yes' : 'No'}`,
        `Followers: ${Number(profile.followers).toLocaleString()}`,
        `Following: ${Number(profile.following).toLocaleString()}`,
        `Likes: ${Number(profile.likes).toLocaleString()}`,
        `Videos: ${Number(profile.videos).toLocaleString()}`,
        `Bio: ${profile.bio}`,
        `URL: https://www.tiktok.com/@${profile.handle}`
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
        { text: `TikTok stalk failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
