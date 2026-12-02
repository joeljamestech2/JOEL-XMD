const COUNTRY_CODES = [
  ['255', 'Tanzania'], ['254', 'Kenya'], ['256', 'Uganda'], ['250', 'Rwanda'],
  ['257', 'Burundi'], ['234', 'Nigeria'], ['233', 'Ghana'], ['27', 'South Africa'],
  ['20', 'Egypt'], ['212', 'Morocco'], ['251', 'Ethiopia'], ['237', 'Cameroon'],
  ['91', 'India'], ['92', 'Pakistan'], ['880', 'Bangladesh'], ['62', 'Indonesia'],
  ['60', 'Malaysia'], ['63', 'Philippines'], ['44', 'United Kingdom'], ['1', 'USA / Canada'],
  ['49', 'Germany'], ['33', 'France'], ['39', 'Italy'], ['34', 'Spain'],
  ['55', 'Brazil'], ['52', 'Mexico'], ['971', 'UAE'], ['966', 'Saudi Arabia'],
  ['90', 'Turkey'], ['81', 'Japan'], ['82', 'South Korea'], ['86', 'China']
];

function detectCountry(digits) {
  const sorted = [...COUNTRY_CODES].sort((a, b) => b[0].length - a[0].length);
  for (const [code, name] of sorted) {
    if (digits.startsWith(code)) {
      return { code, name };
    }
  }
  return { code: '', name: 'Unknown' };
}

function resolveNumber(m, args) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.participant) return ctx.participant.split(':')[0].split('@')[0];
  if (Array.isArray(ctx?.mentionedJid) && ctx.mentionedJid.length > 0) {
    return ctx.mentionedJid[0].split(':')[0].split('@')[0];
  }
  return args.join('').replace(/\D/g, '');
}

export default {
  command: 'truecaller',
  aliases: ['caller', 'numlookup'],
  category: 'stalker tools',
  description: 'Look up caller identity, country, carrier/Truecaller data, and WhatsApp status for a phone number.',
  usage: 'truecaller <number_with_country_code | @user | reply>',

  async execute({ sock, m, from, args, prefix }) {
    const digits = resolveNumber(m, args);
    if (digits.length < 7) {
      return sock.sendMessage(
        from,
        { text: `Provide a full phone number with country code.\nUsage: ${prefix}truecaller 255781144539` },
        { quoted: m, rawFont: true }
      );
    }

    const country = detectCountry(digits);
    const lines = [`*Caller Lookup: +${digits}*`, `Country: ${country.name}${country.code ? ` (+${country.code})` : ''}`];

    // Query Truecaller API if TRUECALLER_INSTALLATION_ID is configured
    const tcToken = process.env.TRUECALLER_INSTALLATION_ID;
    if (tcToken) {
      try {
        const tcUrl = `https://search5-noneu.truecaller.com/v2/search?q=${encodeURIComponent(digits)}&countryCode=&type=4&locAddr=&placement=SEARCHRESULTS,HISTORY,DETAILS&encoding=json`;
        const tcRes = await fetch(tcUrl, {
          headers: {
            Authorization: `Bearer ${tcToken}`,
            'User-Agent': 'Truecaller/13.0.0 (Android;13)'
          }
        });
        if (tcRes.ok) {
          const tcJson = await tcRes.json();
          const entry = tcJson?.data?.[0];
          if (entry) {
            if (entry.name) lines.push(`Truecaller Name: ${entry.name}`);
            if (entry.phones?.[0]?.carrier) lines.push(`Carrier: ${entry.phones[0].carrier}`);
            if (entry.addresses?.[0]?.city) lines.push(`City: ${entry.addresses[0].city}`);
            if (entry.internetAddresses?.[0]?.id) lines.push(`Email: ${entry.internetAddresses[0].id}`);
            if (entry.score !== undefined) lines.push(`Spam Score: ${entry.score}`);
          }
        }
      } catch {
        // Continue with WhatsApp & country lookup
      }
    }

    // Check WhatsApp registration + bio + profile photo
    let ppUrl = '';
    try {
      const [waCheck] = await sock.onWhatsApp(`${digits}@s.whatsapp.net`);
      if (waCheck?.exists) {
        lines.push(`WhatsApp: Registered (${waCheck.jid})`);
        try {
          const statusRes = await sock.fetchStatus(waCheck.jid);
          const item = Array.isArray(statusRes) ? statusRes[0] : statusRes;
          const bio = item?.status?.status || item?.status;
          if (bio) lines.push(`WhatsApp Bio: ${bio}`);
        } catch {
          // Bio hidden
        }
        try {
          ppUrl = await sock.profilePictureUrl(waCheck.jid, 'image');
        } catch {
          ppUrl = '';
        }
      } else {
        lines.push('WhatsApp: Not registered');
      }
    } catch {
      // Ignore WhatsApp check error
    }

    if (!tcToken) {
      lines.push('', 'Tip: Set TRUECALLER_INSTALLATION_ID env var to include Truecaller Caller ID & carrier fields.');
    }

    const caption = lines.join('\n');
    if (ppUrl) {
      try {
        const imgRes = await fetch(ppUrl);
        if (imgRes.ok) {
          const buf = Buffer.from(await imgRes.arrayBuffer());
          return sock.sendMessage(from, { image: buf, caption }, { quoted: m, rawFont: true });
        }
      } catch {
        // Fallback to text
      }
    }

    return sock.sendMessage(from, { text: caption }, { quoted: m, rawFont: true });
  }
};
