export default {
  command: 'vcf',
  aliases: ['contacts', 'savecontacts'],
  category: 'group',
  description: 'Export all group members as a downloadable .vcf contacts file.',
  usage: 'vcf',

  async execute({ sock, m, from, isGroup }) {
    if (!isGroup) {
      return sock.sendMessage(from, { text: 'This command can only be used in a group.' }, { quoted: m });
    }

    const meta = await sock.groupMetadata(from);
    const participants = meta.participants || [];
    const safeGroup = (meta.subject || 'group').replace(/[^a-z0-9_-]+/gi, '_').slice(0, 32);

    const vcards = participants.map((p, index) => {
      const rawJid = p.phoneNumber || p.jid || p.id || '';
      const digits = rawJid.split(':')[0].split('@')[0].replace(/\D/g, '');
      const displayName = `${meta.subject || 'Member'} #${index + 1}`;
      return [
        'BEGIN:VCARD',
        'VERSION:3.0',
        `FN:${displayName}`,
        digits ? `TEL;type=CELL;type=VOICE;waid=${digits}:+${digits}` : '',
        'END:VCARD'
      ]
        .filter(Boolean)
        .join('\n');
    });

    const vcfBuffer = Buffer.from(vcards.join('\n'), 'utf8');
    return sock.sendMessage(
      from,
      {
        document: vcfBuffer,
        mimetype: 'text/vcard',
        fileName: `${safeGroup}_contacts.vcf`,
        caption: `Exported *${participants.length}* group contacts.`
      },
      { quoted: m }
    );
  }
};
