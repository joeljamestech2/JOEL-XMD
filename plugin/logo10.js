const EFFECT_URL = 'https://en.ephoto360.com/create-neon-devil-wings-text-effect-online-free-714.html';
const STYLE_NAME = 'Multicolored Arrow Signature';

async function createEphotoLogo(pageUrl, text) {
  const ua = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36';
  const r1 = await fetch(pageUrl, {
    headers: { 'User-Agent': ua },
    signal: AbortSignal.timeout(25000)
  });
  if (!r1.ok) throw new Error(`Logo page HTTP ${r1.status}`);

  const html = await r1.text();
  const rawCookies = r1.headers.getSetCookie?.() || (r1.headers.get('set-cookie') ? [r1.headers.get('set-cookie')] : []);
  const cookies = rawCookies.map((c) => c.split(';')[0]).join('; ');

  const token = html.match(/name="token"[^>]*value="([^"]+)"/)?.[1];
  const buildServer = html.match(/name="build_server"[^>]*value="([^"]+)"/)?.[1];
  const buildServerId = html.match(/name="build_server_id"[^>]*value="([^"]+)"/)?.[1] || '1';
  if (!token || !buildServer) throw new Error('Missing logo form tokens');

  const radioMatch =
    html.match(/name="(radio0\[radio\])"[^>]*value="([^"]+)"[^>]*checked/) ||
    html.match(/name="(radio0\[radio\])"[^>]*value="([^"]+)"/);

  const boundary = `----Ephoto${Math.random().toString(16).slice(2)}`;
  const parts = [];
  if (radioMatch) parts.push([radioMatch[1], radioMatch[2]]);
  parts.push(['text[]', text], ['submit', 'GO'], ['token', token], ['build_server', buildServer], ['build_server_id', buildServerId]);

  const body =
    parts.map(([k, v]) => `--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}`).join('\r\n') +
    `\r\n--${boundary}--\r\n`;

  const r2 = await fetch(pageUrl, {
    method: 'POST',
    headers: {
      'User-Agent': ua,
      'Content-Type': `multipart/form-data; boundary=${boundary}`,
      Cookie: cookies,
      Referer: pageUrl
    },
    body,
    signal: AbortSignal.timeout(25000)
  });

  const html2 = await r2.text();
  const fv =
    html2.match(/id="form_value_input"[^>]*value="([^"]+)"/) ||
    html2.match(/name="form_value_input"[^>]*value="([^"]+)"/);
  if (!fv) throw new Error('Logo form submission failed');

  const parsed = JSON.parse(fv[1].replace(/&quot;/g, '"'));
  const f3 = new URLSearchParams();
  f3.append('id', parsed.id);
  for (const t of parsed.text || [text]) f3.append('text[]', t);
  if (parsed.radio0?.radio) f3.append('radio0[radio]', parsed.radio0.radio);
  f3.append('token', parsed.token);
  f3.append('build_server', parsed.build_server);
  f3.append('build_server_id', parsed.build_server_id);

  const r3 = await fetch('https://en.ephoto360.com/effect/create-image', {
    method: 'POST',
    headers: {
      'User-Agent': ua,
      'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
      Cookie: cookies,
      'X-Requested-With': 'XMLHttpRequest',
      Referer: pageUrl
    },
    body: f3,
    signal: AbortSignal.timeout(25000)
  });

  const data = await r3.json();
  if (!data?.success || !data?.image) {
    throw new Error(data?.info || 'Failed to render logo image');
  }

  const imgRes = await fetch(`${parsed.build_server}${data.image}`, {
    headers: { 'User-Agent': ua },
    signal: AbortSignal.timeout(25000)
  });
  if (!imgRes.ok) throw new Error(`Image download HTTP ${imgRes.status}`);
  return Buffer.from(await imgRes.arrayBuffer());
}

export default {
  command: 'logo10',
  aliases: ['arrowlogo'],
  category: 'e photo',
  description: `Generate a ${STYLE_NAME} logo image from text.`,
  usage: 'logo10 <text>',

  async execute({ sock, m, from, text, prefix }) {
    const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
    const quotedText = quoted?.conversation || quoted?.extendedTextMessage?.text || '';
    const input = (text.trim() || quotedText.trim()).slice(0, 40);

    if (!input) {
      return sock.sendMessage(
        from,
        { text: `Provide text to generate a logo.\nUsage: ${prefix}logo10 JOEL XMD` },
        { quoted: m }
      );
    }

    try {
      const buffer = await createEphotoLogo(EFFECT_URL, input);
      return sock.sendMessage(
        from,
        { image: buffer, caption: `*${STYLE_NAME}*\nText: ${input}` },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Logo10 failed: ${err?.message || 'Unknown error'}` },
        { quoted: m }
      );
    }
  }
};
