import fs from 'fs';
import path from 'path';

const AUDIO_FILE = path.resolve(process.cwd(), 'library/joel.mp3');

export default {
  command: 'xsing',
  aliases: ['singto', 'voicenote'],
  category: 'downloads',
  description: 'Send library/joel.mp3 as a real voice note to a target phone number.',
  usage: 'xsing <phone_number>',

  async execute({ sock, m, from, text, prefix }) {
    const phoneDigits = (text || '').replace(/\D/g, '');

    if (!phoneDigits || phoneDigits.length < 7) {
      return sock.sendMessage(
        from,
        {
          text: `Provide a valid phone number with country code.\nUsage: ${prefix}xsing 255781144539`
        },
        { quoted: m }
      );
    }

    if (!fs.existsSync(AUDIO_FILE)) {
      return sock.sendMessage(
        from,
        { text: 'Audio file not found at library/joel.mp3' },
        { quoted: m, rawFont: true }
      );
    }

    const targetJid = `${phoneDigits}@s.whatsapp.net`;
    const audioBuffer = fs.readFileSync(AUDIO_FILE);

    try {
      await sock.sendPresenceUpdate('recording', targetJid);
    } catch {
      // Ignore transient presence errors
    }

    await sock.sendMessage(targetJid, {
      audio: audioBuffer,
      mimetype: 'audio/mp4',
      ptt: true
    });
  }
};
