import {
  downloadMediaMessage,
  prepareWAMessageMedia,
  normalizeMessageContent
} from '@whiskeysockets/baileys';
import { execFile } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import os from 'node:os';
import fs from 'node:fs/promises';
import path from 'node:path';

if (!globalThis.asSessions) globalThis.asSessions = new Map();
const asSessions = globalThis.asSessions;
const AS_MAX = 25, AS_SESS = 60;

function asRun(args) {
  return new Promise((res, rej) => {
    execFile('ffmpeg', args, (err, stdout, stderr) => {
      if (err) {
        err.stderr = stderr;
        return rej(err);
      }
      res({ stdout, stderr });
    });
  });
}

function asPatch(p) {
  const M = p && p.Message;
  if (!M || M.asPatched) return;
  if (M.StickerMessage) {
    const enc = M.StickerMessage.encode;
    M.StickerMessage.encode = function (msg, w) {
      const audio = msg && msg.audioMessage;
      if (audio && Object.prototype.hasOwnProperty.call(msg, 'audioMessage')) delete msg.audioMessage;
      const out = enc.call(this, msg, w);
      if (audio && M.AudioMessage) {
        msg.audioMessage = audio;
        M.AudioMessage.encode(audio, w.uint32(210).fork()).ldelim();
      }
      return out;
    };
    if (typeof M.StickerMessage.fromObject === 'function') {
      const fromObj = M.StickerMessage.fromObject;
      M.StickerMessage.fromObject = function (o) {
        const msg = fromObj.call(this, o);
        if (o && o.audioMessage) msg.audioMessage = M.AudioMessage && M.AudioMessage.fromObject ? M.AudioMessage.fromObject(o.audioMessage) : o.audioMessage;
        return msg;
      };
    }
  }
  const encMsg = M.encode;
  M.encode = function (msg, w) {
    const asm = msg && msg.audioStickerMessage;
    if (asm) {
      if (Object.prototype.hasOwnProperty.call(msg, 'stickerMessage')) delete msg.stickerMessage;
      if (Object.prototype.hasOwnProperty.call(msg, 'audioStickerMessage')) delete msg.audioStickerMessage;
    }
    const out = encMsg.call(this, msg, w);
    if (asm && M.FutureProofMessage) {
      msg.audioStickerMessage = asm;
      M.FutureProofMessage.encode(asm, w.uint32(1074).fork()).ldelim();
    }
    return out;
  };
  if (typeof M.fromObject === 'function') {
    const fromObj = M.fromObject;
    M.fromObject = function (o) {
      const msg = fromObj.call(this, o);
      if (o && o.audioStickerMessage) {
        const inner = o.audioStickerMessage.message || o.audioStickerMessage;
        if (inner && inner.stickerMessage && o.audioStickerMessage.message && o.audioStickerMessage.message.stickerMessage && o.audioStickerMessage.message.stickerMessage.audioMessage) {
          inner.stickerMessage.audioMessage = o.audioStickerMessage.message.stickerMessage.audioMessage;
        }
        msg.audioStickerMessage = { message: inner };
        delete msg.stickerMessage;
        if (inner) Object.setPrototypeOf(msg, inner);
      }
      return msg;
    };
  }
  M.asPatched = true;
}

function asPatched() {
  try {
    const protoPkg = require('@whiskeysockets/baileys/WAProto');
    if (protoPkg && protoPkg.proto) {
      asPatch(protoPkg.proto);
    }
  } catch {}
}

function asClear(key) {
  const ex = asSessions.get(key);
  if (ex && ex.timer) clearTimeout(ex.timer);
  asSessions.delete(key);
}

function asExifData(pack, author) {
  const json = {
    'sticker-pack-id': 'com.silenttech.audiosticker',
    'sticker-pack-name': String(pack || ''),
    'sticker-pack-publisher': String(author || ''),
    emojis: ['🔊']
  };
  const head = Buffer.from([0x49, 0x49, 0x2a, 0x00, 0x08, 0x00, 0x00, 0x00, 0x01, 0x00, 0x41, 0x57, 0x07, 0x00, 0x00, 0x00, 0x00, 0x00, 0x16, 0x00, 0x00, 0x00]);
  const jb = Buffer.from(JSON.stringify(json), 'utf-8');
  const exif = Buffer.concat([head, jb]);
  exif.writeUIntLE(jb.length, 14, 4);
  return exif;
}

function asAddExif(webp, exif) {
  if (!Buffer.isBuffer(webp) || webp.length < 16 || webp.toString('ascii', 0, 4) !== 'RIFF' || webp.toString('ascii', 8, 12) !== 'WEBP') return webp;
  const chunks = [];
  let off = 12, hasVp8x = false, anim = false;
  while (off + 8 <= webp.length) {
    const id = webp.toString('ascii', off, off + 4);
    const size = webp.readUInt32LE(off + 4);
    const end = Math.min(webp.length, off + 8 + size + (size % 2));
    if (id === 'VP8X') hasVp8x = true;
    if (id === 'ANIM' || id === 'ANMF') anim = true;
    if (id !== 'EXIF') chunks.push(webp.subarray(off, end));
    off = end;
  }
  if (!hasVp8x) {
    const v = Buffer.alloc(18);
    v.write('VP8X', 0, 4, 'ascii');
    v.writeUInt32LE(10, 4);
    v[8] = 0x18;
    v.writeUIntLE(511, 12, 3);
    v.writeUIntLE(511, 15, 3);
    chunks.unshift(v);
  } else {
    for (const c of chunks) {
      if (c.toString('ascii', 0, 4) === 'VP8X' && c.length >= 18) {
        c[8] |= 0x08;
        if (anim) c[8] |= 0x02;
        break;
      }
    }
  }
  const pad = exif.length % 2 === 1 ? Buffer.from([0x00]) : Buffer.alloc(0);
  const h = Buffer.alloc(8);
  h.write('EXIF', 0, 4, 'ascii');
  h.writeUInt32LE(exif.length, 4);
  const body = Buffer.concat([...chunks, Buffer.concat([h, exif, pad])]);
  const out = Buffer.alloc(12);
  out.write('RIFF', 0, 4, 'ascii');
  out.writeUInt32LE(body.length + 4, 4);
  out.write('WEBP', 8, 4, 'ascii');
  return Buffer.concat([out, body]);
}

function asIsAnim(buf) {
  if (!Buffer.isBuffer(buf) || buf.length < 22) return false;
  if (buf.toString('ascii', 12, 16) === 'VP8X' && (buf[20] & 0x02) !== 0) return true;
  return buf.includes(Buffer.from('ANIM'));
}

async function asVideoWebp(buf) {
  const id = randomBytes(6).toString('hex');
  const inp = path.join(os.tmpdir(), 'as_vid_' + id + '.mp4');
  const outp = path.join(os.tmpdir(), 'as_out_' + id + '.webp');
  const tryOnce = async (fps, qv) => {
    await asRun(['-y', '-i', inp, '-t', '10', '-vf', 'fps=' + fps + ',scale=512:512:force_original_aspect_ratio=increase,crop=512:512,format=rgba,setsar=1', '-c:v', 'libwebp', '-lossless', '0', '-compression_level', '6', '-q:v', String(qv), '-loop', '0', '-preset', 'picture', '-an', '-vsync', '0', outp]);
    return await fs.readFile(outp);
  };
  try {
    await fs.writeFile(inp, buf);
    let webp = null;
    for (const [fps, qv] of [[10, 85], [10, 75], [10, 70], [10, 60], [8, 50], [8, 40]]) {
      webp = await tryOnce(fps, qv);
      if (webp.length <= 500 * 1024) break;
    }
    if (!webp || !asIsAnim(webp)) throw new Error('video did not animate');
    return webp;
  } finally {
    await fs.unlink(inp).catch(() => {});
    await fs.unlink(outp).catch(() => {});
  }
}

async function asImageWebp(buf) {
  const id = randomBytes(6).toString('hex');
  const inp = path.join(os.tmpdir(), 'as_img_' + id + '.jpg');
  const outp = path.join(os.tmpdir(), 'as_img_out_' + id + '.webp');
  try {
    await fs.writeFile(inp, buf);
    await asRun(['-y', '-i', inp, '-vf', 'scale=512:512:force_original_aspect_ratio=increase,crop=512:512,format=rgba,setsar=1', '-c:v', 'libwebp', '-lossless', '0', '-q:v', '85', '-compression_level', '6', '-an', outp]);
    return await fs.readFile(outp);
  } finally {
    await fs.unlink(inp).catch(() => {});
    await fs.unlink(outp).catch(() => {});
  }
}

async function asSticker(buf, kind, pack, author) {
  let webp = buf;
  if (kind === 'video') webp = await asVideoWebp(buf);
  else if (kind === 'image') webp = await asImageWebp(buf);
  return asAddExif(webp, asExifData(pack, author));
}

function asWave(seed, len) {
  const n = len || 64;
  const wf = Buffer.alloc(n);
  for (let i = 0; i < n; i++) {
    const b = seed && seed.length ? seed[(i * 19 + 7) % seed.length] : i * 11;
    wf[i] = 18 + (b % 76);
  }
  return wf;
}

function asDur(stderr) {
  const ms = [...String(stderr || '').matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)];
  if (!ms.length) return 0;
  const l = ms[ms.length - 1];
  const s = Number(l[1]) * 3600 + Number(l[2]) * 60 + Number(l[3]);
  return Number.isFinite(s) ? s : 0;
}

async function asOgg(buf, ext) {
  const id = randomBytes(6).toString('hex');
  const inp = path.join(os.tmpdir(), 'as_au_' + id + '.' + (ext || 'mp3'));
  const outp = path.join(os.tmpdir(), 'as_au_out_' + id + '.ogg');
  try {
    await fs.writeFile(inp, buf);
    const { stderr } = await asRun(['-y', '-i', inp, '-vn', '-map', '0:a:0', '-t', String(AS_MAX), '-af', 'aresample=48000:async=1:first_pts=0', '-c:a', 'libopus', '-b:a', '48k', '-vbr', 'on', '-compression_level', '10', '-ac', '1', '-ar', '48000', '-application', 'audio', '-avoid_negative_ts', 'make_zero', '-f', 'ogg', outp]);
    const ogg = await fs.readFile(outp);
    if (!ogg || ogg.length < 200) throw new Error('Audio output too short.');
    return { ogg, secs: asDur(stderr) };
  } finally {
    await fs.unlink(inp).catch(() => {});
    await fs.unlink(outp).catch(() => {});
  }
}

async function asAudio(sock, buf, ext, fallbackSecs) {
  const { ogg, secs } = await asOgg(buf, ext);
  const { audioMessage } = await prepareWAMessageMedia({ audio: ogg, mimetype: 'audio/ogg; codecs=opus', ptt: true }, { upload: sock.waUploadToServer });
  const picked = secs > 0 ? secs : (fallbackSecs > 0 ? fallbackSecs : 5);
  audioMessage.seconds = Math.max(1, Math.min(AS_MAX, Math.round(picked)));
  audioMessage.ptt = true;
  audioMessage.mimetype = 'audio/ogg; codecs=opus';
  if (!audioMessage.waveform || !audioMessage.waveform.length) audioMessage.waveform = asWave(ogg);
  return audioMessage;
}

async function asSend(sock, chat, stickerBuf, animated, audioMsg) {
  asPatched();
  const prep = await prepareWAMessageMedia({ sticker: stickerBuf, isAnimated: animated }, { upload: sock.waUploadToServer });
  prep.stickerMessage.isAnimated = Boolean(animated);
  prep.stickerMessage.audioMessage = audioMsg;
  const payload = { __proto__: prep, audioStickerMessage: { message: prep }, messageContextInfo: { messageSecret: randomBytes(32) } };
  await sock.relayMessage(chat, payload, {});
}

function asDetect(msgObj) {
  if (!msgObj) return { kind: null, mime: '', seconds: 0 };
  let cur = normalizeMessageContent(msgObj) || msgObj;
  for (let i = 0; i < 6 && cur; i++) {
    const next = cur.ephemeralMessage?.message || cur.viewOnceMessageV2?.message || cur.viewOnceMessageV2Extension?.message || cur.viewOnceMessage?.message || cur.documentWithCaptionMessage?.message || cur.editedMessage?.message;
    if (!next) break;
    cur = next;
  }
  const type = Object.keys(cur).find((k) => /imageMessage|videoMessage|stickerMessage|audioMessage|documentMessage/i.test(k)) || '';
  const obj = cur[type] || cur.videoMessage || cur.imageMessage || cur.stickerMessage || cur.audioMessage || cur.documentMessage || null;
  const mime = String(obj?.mimetype || '').toLowerCase();
  const seconds = Number(obj?.seconds || 0);
  if (/video/i.test(mime) || /videoMessage/i.test(type)) return { kind: 'video', mime: mime || 'video/mp4', seconds };
  if (/webp/i.test(mime) || /stickerMessage/i.test(type)) return { kind: 'webp', mime: 'image/webp', seconds };
  if (/image/i.test(mime) || /imageMessage/i.test(type)) return { kind: 'image', mime: mime || 'image/jpeg', seconds: 0 };
  if (/audio|ogg|opus|mpeg|mp3|wav|m4a|aac/i.test(mime) || /audioMessage/i.test(type)) return { kind: 'audio', mime: mime || 'audio/mpeg', seconds };
  return { kind: null, mime: '', seconds: 0 };
}

export default {
  command: 'audiosticker',
  aliases: ['saudio', 'tovn', 'audio2sticker', 'audiotosticker'],
  category: 'tools',
  description: 'Create an audio sticker or voice note from photo, video, or audio.',
  usage: 'audiosticker [pack|author]',

  async execute({ sock, m, from, args, sender, prefix }) {
    const reply = async (txt) => sock.sendMessage(from, { text: txt }, { quoted: m });
    const react = async (e) => {
      try {
        await sock.sendMessage(from, { react: { text: e, key: m.key } });
      } catch {}
    };

    const dl = async (msgObj, keyId, part) => {
      return await downloadMediaMessage({ key: { remoteJid: from, id: keyId, participant: part }, message: msgObj }, 'buffer', {});
    };

    const key = from + ':' + sender;
    const sess = asSessions.get(key);
    const raw = args.join(' ').trim();
    const ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || m.message?.videoMessage?.contextInfo || {};
    const qm = ctx.quotedMessage;
    const own = asDetect(m.message);
    const quo = asDetect(qm);
    const ownVis = own.kind === 'video' || own.kind === 'image' || own.kind === 'webp';
    const quoVis = quo.kind === 'video' || quo.kind === 'image' || quo.kind === 'webp';
    const ownAud = own.kind === 'audio';
    const quoAud = quo.kind === 'audio';

    if (/^(batal|cancel|stop)$/i.test(raw)) {
      if (!sess) return reply('⚠️ There is no active Audio Sticker session.');
      asClear(key);
      await react('✅');
      return reply('✅ Audio Sticker session cancelled.');
    }

    if (sess && !sess.processing && (ownAud || quoAud) && !ownVis && !quoVis) {
      const audNode = ownAud ? m.message : qm;
      const audInfo = ownAud ? own : quo;
      const audId = ownAud ? m.key.id : ctx.stanzaId;
      const audPart = ownAud ? (m.key.participant || sender) : (ctx.participant || sender);
      sess.processing = true;
      await react('⏳');
      try {
        const audBuf = await dl(audNode, audId, audPart);
        if (!audBuf || !audBuf.length) throw new Error('Failed to download the audio file.');
        const ext = /ogg|opus/i.test(audInfo.mime) ? 'ogg' : /mp4|m4a|aac/i.test(audInfo.mime) ? 'm4a' : 'mp3';
        const audioMsg = await asAudio(sock, audBuf, ext, audInfo.seconds);
        await asSend(sock, from, sess.stickerBuffer, sess.isAnimated, audioMsg);
        asClear(key);
        await react('✅');
      } catch (e) {
        sess.processing = false;
        console.error('[AUDIOSTICKER SESSION ERROR]', e);
        await react('❌');
        await reply('❌ Failed to combine audio with the sticker: ' + String((e && e.message) || e).slice(0, 120));
      }
      return;
    }

    if (!ownVis && !quoVis && !ownAud && !quoAud) {
      if (sess) {
        const rem = Math.max(1, Math.ceil((sess.expiresAt - Date.now()) / 1000));
        return reply('⏳ *SESSION ACTIVE (' + rem + ' SECONDS REMAINING)*\n\nPlease reply to an *MP3 / Voice Note* with *' + prefix + 'audiosticker*.\nType *' + prefix + 'audiosticker cancel* to cancel.');
      }
      return reply('✦ *AUDIO STICKER GENERATOR* ✦\n> _Create a sticker that plays sound when tapped._\n\n*PHOTO MODE*\n1. Reply to a *Photo* with *' + prefix + 'audiosticker*\n2. Then reply to an *MP3 / Voice Note* (max 25s) with *' + prefix + 'audiosticker*\n\n*VIDEO MODE*\nReply to a *Video (max 25s)* with *' + prefix + 'audiosticker* — it becomes an animated sticker with the video audio.\n\nCustom pack: *' + prefix + 'audiosticker PackName|Author*');
    }

    if (!ownVis && !quoVis && (ownAud || quoAud)) {
      return reply('⚠️ *NO PHOTO / STICKER SELECTED*\n\nReply to a *Photo / Sticker* with *' + prefix + 'audiosticker* first. The bot will then give you *60 seconds* to attach the audio.');
    }

    await react('⏳');
    try {
      asPatched();
      let pack = 'SILENT TECH';
      let author = 'SILENT MD';
      if (raw.includes('|')) {
        const parts = raw.split('|').map((s) => s.trim());
        if (parts[0]) pack = parts[0];
        if (parts[1]) author = parts[1];
      }
      const visNode = ownVis ? m.message : qm;
      const visInfo = ownVis ? own : quo;
      const visId = ownVis ? m.key.id : ctx.stanzaId;
      const visPart = ownVis ? (m.key.participant || sender) : (ctx.participant || sender);
      const isVideo = visInfo.kind === 'video';
      const vidSecs = visInfo.seconds || 0;
      if (isVideo && vidSecs > AS_MAX) {
        await react('❌');
        return reply('⚠️ Maximum video duration is *' + AS_MAX + ' seconds* for Audio Stickers.');
      }
      const visData = await dl(visNode, visId, visPart);
      if (!visData || !visData.length) throw new Error('Failed to download the photo/video media.');
      const stickerBuf = await asSticker(visData, visInfo.kind, pack, author);
      const animated = isVideo || asIsAnim(stickerBuf);

      if (ownVis && quoAud) {
        const audBuf = await dl(qm, ctx.stanzaId, ctx.participant || sender);
        if (!audBuf || !audBuf.length) throw new Error('Failed to download the replied audio.');
        const ext = /ogg|opus/i.test(quo.mime) ? 'ogg' : /mp4|m4a|aac/i.test(quo.mime) ? 'm4a' : 'mp3';
        const audioMsg = await asAudio(sock, audBuf, ext, quo.seconds);
        await asSend(sock, from, stickerBuf, animated, audioMsg);
        asClear(key);
        await react('✅');
        return;
      }

      if (isVideo) {
        try {
          const audioMsg = await asAudio(sock, visData, 'mp4', vidSecs);
          await asSend(sock, from, stickerBuf, true, audioMsg);
          asClear(key);
          await react('✅');
          return;
        } catch {}
      }

      asClear(key);
      const timer = setTimeout(() => {
        if (asSessions.has(key)) {
          asSessions.delete(key);
          sock.sendMessage(from, { text: '⏰ *AUDIO STICKER SESSION EXPIRED*\n> _The 60-second waiting period has expired. Please send the photo again._' }, { quoted: m }).catch(() => {});
        }
      }, AS_SESS * 1000);
      asSessions.set(key, { stickerBuffer: stickerBuf, isAnimated: animated, packname: pack, author, expiresAt: Date.now() + AS_SESS * 1000, processing: false, timer });
      return reply('✦ *AUDIO STICKER SESSION ACTIVATED* ✦\n> _Your sticker media has been saved in a temporary session._\n\n*SESSION DETAILS*\n◦ *Pack* : *' + pack + '*\n◦ *Author* : *' + author + '*\n◦ *Type* : `' + (animated ? 'Animated' : 'Static Image') + '`\n◦ *Max Audio* : `' + AS_MAX + ' Seconds`\n◦ *Session Timeout* : `' + AS_SESS + ' Seconds`\n\n*NEXT STEPS*\n1. Reply to an *MP3 / Voice Note* with *' + prefix + 'audiosticker*\n2. Or type *' + prefix + 'audiosticker cancel* to cancel.');
    } catch (e) {
      console.error('[AUDIOSTICKER ERROR]', e);
      await react('❌');
      await reply('❌ Failed to process media: ' + String((e && e.message) || e).slice(0, 120));
    }
  }
};
