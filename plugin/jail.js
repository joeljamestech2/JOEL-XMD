import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs/promises';
import os from 'os';
import path from 'path';
import { downloadContentFromMessage } from '@whiskeysockets/baileys';

const execFileAsync = promisify(execFile);

async function resolveInputImageBuffer(sock, m, sender) {
  const ctx = m.message?.extendedTextMessage?.contextInfo;
  const quoted = ctx?.quotedMessage;
  const imgMsg = m.message?.imageMessage || quoted?.imageMessage;
  if (imgMsg) {
    const stream = await downloadContentFromMessage(imgMsg, 'image');
    const chunks = [];
    for await (const c of stream) chunks.push(c);
    return { buffer: Buffer.concat(chunks), ext: 'jpg' };
  }
  if (quoted?.stickerMessage && !quoted.stickerMessage.isAnimated) {
    const stream = await downloadContentFromMessage(quoted.stickerMessage, 'sticker');
    const chunks = [];
    for await (const c of stream) chunks.push(c);
    return { buffer: Buffer.concat(chunks), ext: 'webp' };
  }

  const targetJid = ctx?.participant || ctx?.mentionedJid?.[0] || sender;
  const ppUrl = await sock.profilePictureUrl(targetJid, 'image').catch(() => '');
  if (!ppUrl) return null;
  const res = await fetch(ppUrl, { signal: AbortSignal.timeout(15000) });
  if (!res.ok) return null;
  return { buffer: Buffer.from(await res.arrayBuffer()), ext: 'jpg' };
}

export default {
  command: 'jail',
  aliases: ['prison', 'busted'],
  category: 'image effects',
  description: 'Put prison bars over a replied image or user avatar.',
  usage: 'jail (reply to image or @mention user)',

  async execute({ sock, m, from, sender }) {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    let inputPath = '';
    const outputPath = path.join(os.tmpdir(), `joel_eff_${id}.png`);

    try {
      const media = await resolveInputImageBuffer(sock, m, sender);
      if (!media) {
        return sock.sendMessage(from, { text: 'Reply to an image or mention a user with a visible profile photo.' }, { quoted: m });
      }

      inputPath = path.join(os.tmpdir(), `joel_in_${id}.${media.ext}`);
      await fs.writeFile(inputPath, media.buffer);

      await execFileAsync(
        'ffmpeg',
        [
          '-y',
          '-i', inputPath,
          '-vf',
          'scale=640:640:force_original_aspect_ratio=increase,crop=640:640,colorchannelmixer=.3:.4:.3:0:.3:.4:.3:0:.3:.4:.3,drawbox=x=60:y=0:w=22:h=640:color=black@0.88:t=fill,drawbox=x=156:y=0:w=22:h=640:color=black@0.88:t=fill,drawbox=x=252:y=0:w=22:h=640:color=black@0.88:t=fill,drawbox=x=348:y=0:w=22:h=640:color=black@0.88:t=fill,drawbox=x=444:y=0:w=22:h=640:color=black@0.88:t=fill,drawbox=x=540:y=0:w=22:h=640:color=black@0.88:t=fill,drawbox=x=0:y=0:w=640:h=24:color=black@0.9:t=fill,drawbox=x=0:y=616:w=640:h=24:color=black@0.9:t=fill',
          '-frames:v', '1',
          outputPath
        ],
        { timeout: 30000 }
      );

      const out = await fs.readFile(outputPath);
      return sock.sendMessage(from, { image: out, caption: '*Locked Up*' }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(from, { text: `Effect failed: ${err?.message || 'Ensure ffmpeg is installed.'}` }, { quoted: m });
    } finally {
      if (inputPath) await fs.unlink(inputPath).catch(() => {});
      await fs.unlink(outputPath).catch(() => {});
    }
  }
};
