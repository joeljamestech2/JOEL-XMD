export function digitsOnly(jid = '') {
  return String(jid).split(':')[0].split('@')[0].replace(/\D/g, '');
}

export function isParticipantMatch(participant, targetJid, altJid = '') {
  const candidates = [
    digitsOnly(participant?.id),
    digitsOnly(participant?.jid),
    digitsOnly(participant?.phoneNumber),
    digitsOnly(participant?.lid),
  ].filter(Boolean);

  const targets = [digitsOnly(targetJid), digitsOnly(altJid)].filter(Boolean);
  return targets.some((t) => candidates.includes(t));
}

export async function getGroupContext(sock, from, m, sender) {
  const metadata = await sock.groupMetadata(from);
  const participants = metadata.participants || [];

  const altSender = m.key.participantAlt || '';
  const botId = sock.user?.id || '';
  const botLid = sock.user?.lid || '';

  const senderMember = participants.find((p) => isParticipantMatch(p, sender, altSender));
  const botMember = participants.find((p) => isParticipantMatch(p, botId, botLid));

  const isUserAdmin = Boolean(senderMember?.admin);
  const isBotAdmin = Boolean(botMember?.admin);

  return { metadata, participants, isUserAdmin, isBotAdmin };
}

export function getTargetJid(m, args = []) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  if (ctx?.mentionedJid?.length) return ctx.mentionedJid[0];
  if (ctx?.participant) return ctx.participant;

  const num = (args[0] || '').replace(/\D/g, '');
  return num.length >= 7 ? `${num}@s.whatsapp.net` : null;
}
