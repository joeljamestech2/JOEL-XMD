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
  command: 'crown',
  aliases: ['royalty', 'king'],
  category: 'image effects',
  description: 'Apply a golden royal crown frame to a replied image or user avatar.',
  usage: 'crown (reply to image or @mention user)',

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
          "scale=540:540:force_original_aspect_ratio=increase,crop=540:540,eq=contrast=1.06:saturation=1.18,pad=640:740:50:110:#18181b,drawbox=x=16:y=16:w=608:h=708:color=#eab308:t=6,drawtext=text='KING / QUEEN':fontcolor=#facc15:fontsize=42:x=(w-text_w)/2:y=38,drawtext=text='CROWNED ROYALTY':fontcolor=#fef08a:fontsize=28:x=(w-text_w)/2:y=672",
          '-frames:v', '1',
          outputPath
        ],
        { timeout: 30000 }
      );

      const out = await fs.readFile(outputPath);
      return sock.sendMessage(from, { image: out, caption: '*Crowned Royalty*' }, { quoted: m });
    } catch (err) {
      return sock.sendMessage(from, { text: `Effect failed: ${err?.message || 'Ensure ffmpeg is installed.'}` }, { quoted: m });
    } finally {
      if (inputPath) await fs.unlink(inputPath).catch(() => {});
      await fs.unlink(outputPath).catch(() => {});
    }
  }
};
