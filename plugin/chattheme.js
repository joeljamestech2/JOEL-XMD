import { downloadMediaMessage } from '@whiskeysockets/baileys';
import * as _asFs from 'node:fs/promises';

const _stNormHex = h => {
  const COLORS = {
    red: 'FF0000', green: '00FF00', blue: '0000FF', yellow: 'FFFF00',
    orange: 'FF8000', pink: 'FF69B4', purple: '800080', black: '000000',
    white: 'FFFFFF', brown: 'A52A2A', grey: '808080', gray: '808080',
    cyan: '00FFFF', lime: '00FF00', gold: 'FFD700', silver: 'C0C0C0',
    maroon: '800000', navy: '000080', teal: '008080', magenta: 'FF00FF',
    violet: '8A2BE2', indigo: '4B0082', peach: 'FFDAB9', sky: '87CEEB',
    mint: '98FF98', coral: 'FF7F50', lavender: 'E6E6FA', crimson: 'DC143C',
    turquoise: '40E0D0'
  };
  const name = String(h || '').trim().toLowerCase();
  if (COLORS[name]) return '#' + COLORS[name] + 'FF';
  const s = name.replace(/^#/, '').toUpperCase();
  if (/^[0-9A-F]{6}$/.test(s)) return '#' + s + 'FF';
  if (/^[0-9A-F]{8}$/.test(s)) return '#' + s;
  return null;
};

function __stThemePatchProto(p) {
  const M = p && p.Message;
  if (!M || M.__stThemePatched) return;
  const PM = M.ProtocolMessage;
  if (PM) {
    if (PM.Type && PM.Type.CHAT_THEME_SETTING == null) {
      PM.Type.CHAT_THEME_SETTING = 34;
      PM.Type[34] = 'CHAT_THEME_SETTING';
    }
    if (typeof PM.encode === 'function') {
      const prevPMEncode = PM.encode;
      PM.encode = function (message, writer) {
        const cts = message && message.chatThemeSetting;
        if (cts && Object.prototype.hasOwnProperty.call(message, 'chatThemeSetting')) delete message.chatThemeSetting;
        const w = prevPMEncode.call(this, message, writer);
        if (cts) {
          message.chatThemeSetting = cts;
          const sub = w.uint32(242).fork();
          if (cts.settingTimestampMs != null) sub.uint32(8).int64(cts.settingTimestampMs);
          if (cts.clearTheme) sub.uint32(16).bool(true);
          if (cts.colorSchemeId) sub.uint32(26).string(cts.colorSchemeId);
          if (cts.solidColor) {
            const sc = sub.uint32(90).fork();
            if (cts.solidColor.backgroundLightArgb != null) sc.uint32(13).fixed32(cts.solidColor.backgroundLightArgb >>> 0);
            if (cts.solidColor.backgroundDarkArgb != null) sc.uint32(21).fixed32(cts.solidColor.backgroundDarkArgb >>> 0);
            if (cts.solidColor.isDoodleEnabled != null) sc.uint32(24).bool(!!cts.solidColor.isDoodleEnabled);
            sc.ldelim();
          }
          if (cts.customImage) {
            const ci = sub.uint32(106).fork();
            if (cts.customImage.directPath) ci.uint32(10).string(cts.customImage.directPath);
            if (cts.customImage.mediaKey) ci.uint32(18).bytes(cts.customImage.mediaKey);
            if (cts.customImage.fileEncSha256) ci.uint32(26).bytes(cts.customImage.fileEncSha256);
            if (cts.customImage.fileSha256) ci.uint32(34).bytes(cts.customImage.fileSha256);
            if (cts.customImage.dimLevel != null) ci.uint32(45).float(cts.customImage.dimLevel);
            ci.ldelim();
          }
          sub.ldelim();
        }
        return w;
      };
    }
    if (typeof PM.fromObject === 'function') {
      const prevPMFromObj = PM.fromObject;
      PM.fromObject = function (object) {
        const msg = prevPMFromObj.call(this, object);
        if (object && object.chatThemeSetting) msg.chatThemeSetting = object.chatThemeSetting;
        return msg;
      };
    }
  }
  M.__stThemePatched = true;
}

function __stThemeEnsurePatched() {
  try {
    const protoPkg = require('@whiskeysockets/baileys/WAProto');
    if (protoPkg && protoPkg.proto) __stThemePatchProto(protoPkg.proto);
  } catch {}
}

const __stThemeArgb = (name) => {
  const h = _stNormHex(name);
  if (!h) return null;
  return (0xFF000000 | parseInt(h.slice(1, 7), 16)) >>> 0;
};

const __stThemeRestartSoon = () => {
  setTimeout(() => { try { process.exit(0); } catch {} }, 1500);
};

const __stThemeNeedRestart = () => globalThis.__stThemeServerPatch === 'patched';

const __stThemeSend = async (sock, jid, setting, reply, cmdText) => {
  __stThemeEnsurePatched();
  const _sp = globalThis.__stThemeServerPatch;
  if (_sp === 'patched') {
    if (reply) await reply('✅ Server patch installed — restarting the bot once to load it. Run ' + (cmdText || 'the command') + ' again in ~20 seconds.');
    __stThemeRestartSoon();
    return 'restart';
  }
  if (typeof _sp === 'string' && _sp.indexOf('failed') === 0) {
    if (reply) await reply('⚠️ The server patch could not be applied (' + _sp + ') — the theme cannot apply without it.');
    return 'failed';
  }
  await sock.relayMessage(jid, {
    protocolMessage: { type: 34, chatThemeSetting: Object.assign({ settingTimestampMs: Date.now() }, setting) }
  }, { additionalAttributes: { type: 'media' } });
  return 'sent';
};

function __stThemePatchServerFile() {
  try {
    const _fs = require('node:fs');
    const _path = require('node:path');
    const _main = require.resolve('@whiskeysockets/baileys');
    const _send = _path.join(_path.dirname(_main), 'Socket', 'messages-send.js');
    let _src = _fs.readFileSync(_send, 'utf8');
    const _branchNeedle = "return 'chat_theme';";
    if (_src.includes(_branchNeedle)) return 'present';
    const _branch14 = "        if (message.protocolMessage && message.protocolMessage.type === 34) {\n            return 'chat_theme';\n        }\n";
    const _anchor14 = "    const getMediaType = (message) => {\n        if (message.imageMessage) {";
    const _branchVan = "    if (message.protocolMessage && message.protocolMessage.type === 34) {\n      return 'chat_theme';\n    }\n";
    const _anchorVan = "  const getMediaType = message => {\n    if (message.imageMessage) {";
    if (_src.includes(_anchor14)) {
      _src = _src.replace(_anchor14, "    const getMediaType = (message) => {\n" + _branch14 + "        if (message.imageMessage) {");
    } else if (_src.includes(_anchorVan)) {
      _src = _src.replace(_anchorVan, "  const getMediaType = message => {\n" + _branchVan + "    if (message.imageMessage) {");
    } else {
      return 'failed: getMediaType anchor not found';
    }
    _fs.writeFileSync(_send, _src);
    const _after = _fs.readFileSync(_send, 'utf8');
    if (!_after.includes(_branchNeedle)) return 'failed: write did not stick';
    return 'patched';
  } catch (e) {
    return 'failed: ' + (e && e.message ? e.message : String(e));
  }
}

if (globalThis.__stThemeServerPatch == null) {
  globalThis.__stThemeServerPatch = __stThemePatchServerFile();
}

function __stWallpaperFixMappings() {
  try {
    const _b = require('@whiskeysockets/baileys');
    const _hk = _b.MEDIA_HKDF_KEY_MAPPING;
    const _pm = _b.MEDIA_PATH_MAP;
    if (_hk && _hk['chat-wallpaper-image'] == null) _hk['chat-wallpaper-image'] = 'Chat Wallpaper';
    if (_pm && _pm['chat-wallpaper-image'] == null) _pm['chat-wallpaper-image'] = '/mms/image';
  } catch {}
}

export default {
  command: 'theme',
  aliases: ['chattheme', 'bubblecolor', 'wallpaper', 'themecheck'],
  category: 'owner',
  description: 'Manage shared chat themes, bubble colours, and wallpapers for everyone in the chat.',
  usage: 'theme <color|off> | bubblecolor <name> | wallpaper',

  async execute({ sock, m, from, args, command, isOwner }) {
    const reply = async (txt) => sock.sendMessage(from, { text: txt }, { quoted: m });
    if (!isOwner) return reply('🔒 Owner only.');

    const cmd = command.toLowerCase();

    if (cmd === 'bubblecolor' || cmd === 'chatbubble' || cmd === 'bubblecolour') {
      const __stBubbles = {
        blue: 'Default-Blue@Minimal',
        tonal: 'Default-Blue@Tonal@Minimal',
        emerald: 'Emerald@Minimal',
        emeraldtonal: 'Emerald@Tonal@Minimal',
        pink: 'Pink@Minimal',
        red: 'Red@Minimal',
        royal: 'Royal-Blue@Minimal',
        purple: 'Tyrian-Purple@Minimal',
        green: 'WhatsApp-Green@Minimal'
      };
      const sub = (args[0] || '').toLowerCase();
      if (!sub || sub === 'list' || sub === 'help') {
        return reply('🫧 *BUBBLE COLOUR — chat bubble theme for everyone in this chat*\n\n.bubblecolor <name> — set the bubble colour\n\nblue, tonal, emerald, emeraldtonal, pink, red, royal, purple, green');
      }
      const id = __stBubbles[sub];
      if (!id) return reply('🫧 Unknown bubble "' + sub + '". Use .bubblecolor list for the names.');
      const _sT = await __stThemeSend(sock, from, { colorSchemeId: id }, reply, '.bubblecolor ' + sub);
      if (_sT !== 'sent') return;
      return reply('✅ Bubble colour set to ' + sub + ' for everyone in this chat.');
    }

    if (cmd === 'wallpaper' || cmd === 'wall' || cmd === 'setwallpaper' || cmd === 'chatwallpaper') {
      if (__stThemeNeedRestart()) {
        __stThemeRestartSoon();
        return reply('✅ Server patch installed — restarting the bot once to load it. Run .wallpaper again in ~20 seconds.');
      }
      try {
        const _ctx = m.message?.extendedTextMessage?.contextInfo || m.message?.imageMessage?.contextInfo || m.message?.videoMessage?.contextInfo;
        const _qm = _ctx?.quotedMessage;
        let _media = null;
        if (_qm && _qm.imageMessage) {
          const _quoted = {
            key: {
              remoteJid: m.key.remoteJid,
              id: _ctx.stanzaId,
              ...(_ctx.participant ? { participant: _ctx.participant } : {}),
              ...(m.key.remoteJidAlt ? { remoteJidAlt: m.key.remoteJidAlt } : {})
            },
            message: _qm
          };
          const _buf = await downloadMediaMessage(_quoted, 'buffer', {}, {});
          if (!Buffer.isBuffer(_buf) || _buf.length === 0) return reply('Could not download that image. Try again.');
          _media = _buf;
        } else if (args[0] && /^https?:\/\//i.test(args[0])) {
          _media = { url: args[0] };
        } else {
          return reply('🖼️ *WALLPAPER — custom background image for everyone in this chat*\n\nReply to an image with .wallpaper, or send .wallpaper <image-url>\n\nThe image becomes the chat background for everyone.');
        }
        __stWallpaperFixMappings();
        const { encryptedStream } = require('@whiskeysockets/baileys');
        if (typeof encryptedStream !== 'function') return reply('Wallpaper failed: this Baileys version has no encryptedStream.');
        const _enc = await encryptedStream(_media, 'chat-wallpaper-image', { logger: sock.logger });
        let _directPath = null;
        try {
          const _up = await sock.waUploadToServer(_enc.encFilePath, { mediaType: 'chat-wallpaper-image', fileEncSha256B64: _enc.fileEncSha256.toString('base64') });
          _directPath = _up && _up.directPath;
        } finally {
          await _asFs.unlink(_enc.encFilePath).catch(() => {});
        }
        if (!_directPath) return reply('Wallpaper upload failed — the server returned no directPath.');
        const _s = await __stThemeSend(sock, from, { customImage: { directPath: _directPath, mediaKey: _enc.mediaKey, fileEncSha256: _enc.fileEncSha256, fileSha256: _enc.fileSha256, dimLevel: 0 } }, reply, '.wallpaper');
        if (_s !== 'sent') return;
        return reply('✅ Wallpaper set for everyone in this chat.');
      } catch (e) {
        return reply('Wallpaper failed: ' + (e && e.message ? e.message : String(e)));
      }
    }

    if (cmd === 'themecheck' || cmd === 'themestatus' || cmd === 'checktheme') {
      try {
        globalThis.__stThemeServerPatch = __stThemePatchServerFile();
        const _fs = require('node:fs');
        const _path = require('node:path');
        const _main = require.resolve('@whiskeysockets/baileys');
        const _send = _path.join(_path.dirname(_main), 'Socket', 'messages-send.js');
        let _pkgVer = '?';
        try { _pkgVer = JSON.parse(_fs.readFileSync(_path.join(_path.dirname(_main), 'package.json'), 'utf8')).version || '?'; } catch {}
        const _src = _fs.readFileSync(_send, 'utf8');
        const _hasBranch = _src.includes("return 'chat_theme';");
        const _count = (_src.match(/chat_theme/g) || []).length;
        let _admin = '?';
        try {
          const _md = await sock.groupMetadata(from);
          const _me = String((sock.user && sock.user.id) || '').split(':')[0];
          const _p = (_md.participants || []).find(x => String(x.id || '').split(':')[0] === _me);
          _admin = _p ? String(!!_p.admin) : 'bot not in group?';
        } catch { _admin = 'n/a (not a group?)'; }
        let _msg = '🔍 *THEME CHECK*\n\npatch state: ' + String(globalThis.__stThemeServerPatch) + '\nBaileys: ' + _pkgVer + '\nbranch in file: ' + _hasBranch + '\nchat_theme mentions: ' + _count + '\nbot is group admin: ' + _admin;
        if (globalThis.__stThemeServerPatch === 'patched') _msg += '\n\nPatch was just applied — run .theme red now, the bot restarts once, then run it again.';
        return reply(_msg);
      } catch (e) {
        return reply('Theme check failed: ' + (e && e.message ? e.message : String(e)));
      }
    }

    // Default .theme command
    const sub = (args[0] || '').toLowerCase();
    if (!sub || sub === 'list' || sub === 'help') {
      return reply('🎨 *CHAT THEME — background colour for everyone in this chat*\n\n.theme <colour> — set a solid background colour\n.theme off — remove the theme (back to default)\n\nColours: red, blue, green, yellow, orange, pink, purple, black, white, brown, grey, cyan, lime, gold, silver, maroon, navy, teal, magenta, violet, indigo, peach, sky, mint, coral, lavender, crimson, turquoise — or a hex like FF0000');
    }
    if (sub === 'off' || sub === 'clear' || sub === 'default') {
      const _sT = await __stThemeSend(sock, from, { clearTheme: true }, reply, '.theme off');
      if (_sT !== 'sent') return;
      return reply('✅ Theme cleared — this chat is back to the default background for everyone.');
    }
    const argb = __stThemeArgb(sub);
    if (argb == null) return reply('🎨 Unknown colour "' + sub + '". Use .theme list for colour names.');
    const _sT = await __stThemeSend(sock, from, { solidColor: { backgroundLightArgb: argb, backgroundDarkArgb: argb, isDoodleEnabled: false } }, reply, '.theme ' + sub);
    if (_sT !== 'sent') return;
    return reply('✅ Background set to ' + sub + ' for everyone in this chat.');
  }
};
