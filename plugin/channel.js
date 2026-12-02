export default {
  command: 'channel',
  aliases: ['newsletter', 'newsletterid'],
  category: 'owner',
  description: 'Fetch WhatsApp Channel (newsletter) metadata and JID from an invite link or JID.',
  usage: 'channel [newsletterid] <https://whatsapp.com/channel/...|jid>',

  async execute({ sock, m, from, args, command, isOwner, prefix }) {
    if (!isOwner) {
      return sock.sendMessage(from, { text: 'Owner only command.' }, { quoted: m });
    }

    const rawInput =
      args[0]?.toLowerCase() === 'newsletterid' ? args.slice(1).join(' ').trim() : args.join(' ').trim();

    if (!rawInput) {
      return sock.sendMessage(
        from,
        {
          text: `Provide a WhatsApp Channel invite link or newsletter JID.\nUsage: ${prefix}${command === 'newsletterid' ? 'newsletterid' : 'channel newsletterid'} https://whatsapp.com/channel/XXXXXXXX`
        },
        { quoted: m, rawFont: true }
      );
    }

    try {
      let meta = null;
      const inviteMatch = rawInput.match(/whatsapp\.com\/channel\/([0-9A-Za-z_-]+)/i);

      if (inviteMatch) {
        meta = await sock.newsletterMetadata('invite', inviteMatch[1]);
      } else if (rawInput.endsWith('@newsletter')) {
        meta = await sock.newsletterMetadata('jid', rawInput);
      } else {
        meta = await sock.newsletterMetadata('invite', rawInput);
      }

      if (!meta) {
        return sock.sendMessage(from, { text: 'Could not retrieve channel metadata.' }, { quoted: m });
      }

      const text = [
        `*WhatsApp Channel Info*`,
        `Name: ${meta.name || meta.thread_metadata?.name?.text || 'Unknown'}`,
        `Newsletter ID: ${meta.id || 'N/A'}`,
        `Subscribers: ${meta.subscribers ?? meta.thread_metadata?.subscribers_count ?? 'N/A'}`,
        `Verification: ${meta.verification || meta.thread_metadata?.verification || 'NONE'}`,
        meta.description || meta.thread_metadata?.description?.text
          ? `Description: ${meta.description || meta.thread_metadata?.description?.text}`
          : ''
      ]
        .filter(Boolean)
        .join('\n');

      return sock.sendMessage(from, { text }, { quoted: m, rawFont: true });
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Channel lookup failed: ${err?.message || 'Unsupported or invalid channel link'}` },
        { quoted: m }
      );
    }
  }
};
