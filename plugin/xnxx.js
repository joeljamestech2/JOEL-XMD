export default {
  command: 'xnxx',
  aliases: ['xnxxsearch', 'xnxxdl'],
  description: 'Search and download video via XNXX API',
  async execute({ sock, m, from, args, text, isOwner }) {
    if (!isOwner) {
      await sock.sendMessage(from, { text: '❌ This is an owner-only command!' }, { quoted: m });
      return;
    }

    const query = text || args.join(' ');
    if (!query) {
      await sock.sendMessage(from, { text: '❌ Please provide a search query! Example: .xnxx asmr' }, { quoted: m });
      return;
    }

    try {
      await sock.sendMessage(from, { text: `🔍 Searching XNXX for "${query}"...` }, { quoted: m });
      const searchRes = await fetch(`https://apis.davidcyril.name.ng/xxx/xnxx?q=${encodeURIComponent(query)}`);
      const searchData = await searchRes.json();

      if (!searchData.success || !searchData.data?.results || searchData.data.results.length === 0) {
        await sock.sendMessage(from, { text: '❌ No results found for your query.' }, { quoted: m });
        return;
      }

      const topResult = searchData.data.results[0];
      const videoPageUrl = topResult.url;

      await sock.sendMessage(from, { text: `📥 Downloading "${topResult.title}" (${topResult.duration || 'N/A'})...` }, { quoted: m });

      const dlRes = await fetch(`https://apis.davidcyril.name.ng/download/xnxx?url=${encodeURIComponent(videoPageUrl)}`);
      const dlData = await dlRes.json();

      if (!dlData.status || !dlData.result?.download) {
        await sock.sendMessage(from, { text: '❌ Failed to fetch video download link.' }, { quoted: m });
        return;
      }

      const downloadUrl = dlData.result.download.high_quality || dlData.result.download.low_quality;
      const caption = `*🎬 Title:* ${dlData.result.title}\n*⏳ Duration:* ${dlData.result.duration}\n*📊 Info:* ${dlData.result.info}\n\n_Powered by JOEL-XMD_`;

      await sock.sendMessage(from, {
        video: { url: downloadUrl },
        caption: caption
      }, { quoted: m });

    } catch (err) {
      await sock.sendMessage(from, { text: `❌ Error executing xnxx command: ${err.message}` }, { quoted: m });
    }
  }
};
