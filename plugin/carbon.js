export default {
  command: 'carbon',
  aliases: ['carboncode', 'codeimg'],
  category: 'gfx maker',
  description: 'Render source code or text as a styled Carbon syntax-highlighted image.',
  usage: 'carbon <code> (or reply to code text)',

  async execute({ sock, m, from, text, prefix }) {
    const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText = quoted?.conversation || quoted?.extendedTextMessage?.text || '';
    const code = (text.trim() || quotedText.trim()).slice(0, 2000);

    if (!code) {
      return sock.sendMessage(
        from,
        { text: `Provide code or reply to a message.\nUsage: ${prefix}carbon console.log("JOEL-XMD");` },
        { quoted: m, rawFont: true }
      );
    }

    try {
      const res = await fetch('https://carbonara.solopov.dev/api/cook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          theme: 'dracula',
          backgroundColor: 'rgba(15, 23, 42, 1)',
          dropShadow: true,
          exportSize: '2x',
          fontFamily: 'JetBrains Mono',
          windowTheme: 'none',
          paddingVertical: '40px',
          paddingHorizontal: '40px'
        }),
        signal: AbortSignal.timeout(25000)
      });
      if (!res.ok) throw new Error(`Carbon API HTTP ${res.status}`);

      const buffer = Buffer.from(await res.arrayBuffer());
      return sock.sendMessage(from, { image: buffer, caption: '*Carbon Code Snapshot*' }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Carbon failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
