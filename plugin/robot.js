import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { downloadContentFromMessage } from '@whiskeysockets/baileys';

const execFileAsync = promisify(execFile);

function extractTargetAudio(m) {
  const quoted = m.message?.extendedTextMessage?.contextInfo?.quotedMessage;
  const target = quoted || m.message;
  if (!target) return null;

  if (target.audioMessage) {
    return { msg: target.audioMessage, type: 'audio', ptt: Boolean(target.audioMessage.ptt), ext: 'ogg' };
  }
  if (target.videoMessage) {
    return { msg: target.videoMessage, type: 'video', ptt: false, ext: 'mp4' };
  }
  if (target.documentMessage && /^audio\//i.test(target.documentMessage.mimetype || '')) {
    return { msg: target.documentMessage, type: 'document', ptt: false, ext: 'mp3' };
  }
  return null;
}

export default {
  command: 'robot',
  aliases: ['robotvoice'],
  category: 'audio edit',
  description: 'Apply a metallic robotic voice effect to replied audio.',
  usage: 'robot (reply to audio/voice note)',

  async execute({ sock, m, from, prefix }) {
    const media = extractTargetAudio(m);
    if (!media) {
      return sock.sendMessage(
        from,
        { text: `Reply to an audio message or voice note with *${prefix}robot*` },
        { quoted: m }
      );
    }

    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const inputPath = path.join(os.tmpdir(), `joel_in_${id}.${media.ext}`);
    const outputPath = path.join(os.tmpdir(), `joel_out_${id}.mp3`);

    try {
      const stream = await downloadContentFromMessage(media.msg, media.type);
      const chunks = [];
      for await (const chunk of stream) chunks.push(chunk);
      await fs.writeFile(inputPath, Buffer.concat(chunks));

      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-i', inputPath,
          '-af', "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75",
          '-vn',
          outputPath
        ],
        { timeout: 30000 }
      );

      const outputBuffer = await fs.readFile(outputPath);
      return sock.sendMessage(
        from,
        { audio: outputBuffer, mimetype: 'audio/mpeg', ptt: media.ptt },
        { quoted: m }
      );
    } catch (err) {
      return sock.sendMessage(
        from,
        { text: `Audio edit failed: ${err?.message || 'Ensure ffmpeg is installed.'}` },
        { quoted: m }
      );
    } finally {
      await fs.unlink(inputPath).catch(() => {});
      await fs.unlink(outputPath).catch(() => {});
    }
  }
};
