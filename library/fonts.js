import fs from 'node:fs';
import path from 'node:path';

const UPPER = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const LOWER = 'abcdefghijklmnopqrstuvwxyz';
const DIGITS = '0123456789';

const FONT_DEFS = {
  normal: {
    name: 'Normal',
    upper: UPPER,
    lower: LOWER,
    digits: DIGITS,
  },
  smallcaps: {
    name: 'Small Caps',
    upper: 'ᴀʙᴄᴅᴇғɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ',
    lower: 'ᴀʙᴄᴅᴇғɢʜɪᴊᴋʟᴍɴᴏᴘǫʀsᴛᴜᴠᴡxʏᴢ',
  },
  bold: {
    name: 'Serif Bold',
    upper: '𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙',
    lower: '𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳',
    digits: '𝟎𝟏𝟐𝟑𝟒𝟓𝟔𝟕𝟖𝟗',
  },
  sansbold: {
    name: 'Sans Bold',
    upper: '𝗔𝗕𝗖𝗗𝗘𝗙𝗚𝗛𝗜𝗝𝗞𝗟𝗠𝗡𝗢𝗣𝗤𝗥𝗦𝗧𝗨𝗩𝗪𝗫𝗬𝗭',
    lower: '𝗮𝗯𝗰𝗱𝗲𝗳𝗴𝗵𝗶𝗷𝗸𝗹𝗺𝗻𝗼𝗽𝗾𝗿𝘀𝘁𝘂𝘃𝘄𝘅𝘆𝘇',
    digits: '𝟬𝟭𝟮𝟯𝟰𝟱𝟲𝟳𝟴𝟵',
  },
  italic: {
    name: 'Serif Italic',
    upper: '𝐴𝐵𝐶𝐷𝐸𝐹𝐺𝐻𝐼𝐽𝐾𝐿𝑀𝑁𝑂𝑃𝑄𝑅𝑆𝑇𝑈𝑉𝑊𝑋𝑌𝑍',
    lower: '𝑎𝑏𝑐𝑑𝑒𝑓𝑔ℎ𝑖𝑗𝑘𝑙𝑚𝑛𝑜𝑝𝑞𝑟𝑠𝑡𝑢𝑣𝑤𝑥𝑦𝑧',
  },
  bolditalic: {
    name: 'Serif Bold Italic',
    upper: '𝑨𝑩𝑪𝑫𝑬𝑭𝑮𝑯𝑰𝑱𝑲𝑳𝑴𝑵𝑶𝑷𝑸𝑹𝑺𝑻𝑼𝑽𝑾𝑿𝒀𝒁',
    lower: '𝒂𝒃𝒄𝒅𝒆𝒇𝒈𝒉𝒊𝒋𝒌𝒍𝒎𝒏𝒐𝒑𝒒𝒓𝒔𝒕𝒖𝒗𝒘𝒙𝒚𝒛',
  },
  sans: {
    name: 'Sans Serif',
    upper: '𝖠𝖡𝖢𝖣𝖤𝖥𝖦𝖧𝖨𝖩𝖪𝖫𝖬𝖭𝖮𝖯𝖰𝖱𝖲𝖳𝖴𝖵𝖶𝖷𝖸𝖹',
    lower: '𝖺𝖻𝖼𝖽𝖾𝖿𝗀𝗁𝗂𝗃𝗄𝗅𝗆𝗇𝗈𝗉𝗊𝗋𝗌𝗍𝗎𝗏𝗐𝗑𝗒𝗓',
    digits: '𝟢𝟣𝟤𝟥𝟦𝟧𝟨𝟩𝟪𝟫',
  },
  sansitalic: {
    name: 'Sans Italic',
    upper: '𝘈𝘉𝘊𝘋𝘌𝘍𝘎𝘏𝘐𝘑𝘒𝘓𝘔𝘕𝘖𝘗𝘘𝘙𝘚𝘛𝘜𝘝𝘞𝘟𝘠𝘡',
    lower: '𝘢𝘣𝘤𝘥𝘦𝘧𝘨𝘩𝘪𝘫𝘬𝘭𝘮𝘯𝘰𝘱𝘲𝘳𝘴𝘵𝘶𝘷𝘸𝘹𝘺𝘻',
  },
  sansbolditalic: {
    name: 'Sans Bold Italic',
    upper: '𝘼𝘽𝘾𝘿𝙀𝙁𝙂𝙃𝙄𝙅𝙆𝙇𝙈𝙉𝙊𝙋𝙌𝙍𝙎𝙏𝙐𝙑𝙒𝙓𝙔𝙕',
    lower: '𝙖𝙗𝙘𝙙𝙚𝙛𝙜𝙝𝙞𝙟𝙠𝙡𝙢𝙣𝙤𝙥𝙦𝙧𝙨𝙩𝙪𝙫𝙬𝙭𝙮𝙯',
  },
  monospace: {
    name: 'Monospace',
    upper: '𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉',
    lower: '𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣',
    digits: '𝟶𝟷𝟸𝟹𝟺𝟻𝟼𝟽𝟾𝟿',
  },
  script: {
    name: 'Script',
    upper: '𝒜ℬ𝒞𝒟ℰℱ𝒢ℋℐ𝒥𝒦ℒℳ𝒩𝒪𝒫𝒬ℛ𝒮𝒯𝒰𝒱𝒲𝒳𝒴𝒵',
    lower: '𝒶𝒷𝒸𝒹ℯ𝒻ℊ𝒽𝒾𝒿𝓀𝓁𝓂𝓃ℴ𝓅𝓆𝓇𝓈𝓉𝓊𝓋𝓌𝓍𝓎𝓏',
  },
  boldscript: {
    name: 'Bold Script',
    upper: '𝓐𝓑𝓒𝓓𝓔𝓕𝓖𝓗𝓘𝓙𝓚𝓛𝓜𝓝𝓞𝓟𝓠𝓡𝓢𝓣𝓤𝓥𝓦𝓧𝓨𝓩',
    lower: '𝓪𝓫𝓬𝓭𝓮𝓯𝓰𝓱𝓲𝓳𝓴𝓵𝓶𝓷𝓸𝓹𝓺𝓻𝓼𝓽𝓾𝓿𝔀𝔁𝔂𝔃',
  },
  fraktur: {
    name: 'Gothic',
    upper: '𝔄𝔅ℭ𝔇𝔈𝔉𝔊ℌℑ𝔍𝔎𝔏𝔐𝔑𝔒𝔓𝔔ℜ𝔖𝔗𝔘𝔙𝔚𝔛𝔜ℨ',
    lower: '𝔞𝔟𝔠𝔡𝔢𝔣𝔤𝔥𝔦𝔧𝔨𝔩𝔪𝔫𝔬𝔭𝔮𝔯𝔰𝔱𝔲𝔳𝔴𝔵𝔶𝔷',
  },
  boldfraktur: {
    name: 'Bold Gothic',
    upper: '𝕬𝕭𝕮𝕯𝕰𝕱𝕲𝕳𝕴𝕵𝕶𝕷𝕸𝕹𝕺𝕻𝕼𝕽𝕾𝕿𝖀𝖁𝖂𝖃𝖄𝖅',
    lower: '𝖆𝖇𝖈𝖉𝖊𝖋𝖌𝖍𝖎𝖏𝖐𝖑𝖒𝖓𝖔𝖕𝖖𝖗𝖘𝖙𝖚𝖛𝖜𝖝𝖞𝖟',
  },
  doublestruck: {
    name: 'Double Struck',
    upper: '𝔸𝔹ℂ𝔻𝔼𝔽𝔾ℍ𝕀𝕁𝕂𝕃𝕄ℕ𝕆ℙℚℝ𝕊𝕋𝕌𝕍𝕎𝕏𝕐ℤ',
    lower: '𝕒𝕓𝕔𝕕𝕖𝕗𝕘𝕙𝕚𝕛𝕜𝕝𝕞𝕟𝕠𝕡𝕢𝕣𝕤𝕥𝕦𝕧𝕨𝕩𝕪𝕫',
    digits: '𝟘𝟙𝟚𝟛𝟜𝟝𝟞𝟟𝟠𝟡',
  },
  circled: {
    name: 'Circled',
    upper: 'ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏ',
    lower: 'ⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ',
    digits: '⓪①②③④⑤⑥⑦⑧⑨',
  },
  fullwidth: {
    name: 'Fullwidth',
    upper: 'ＡＢＣＤＥＦＧＨＩＪＫＬＭＮＯＰＱＲＳＴＵＶＷＸＹＺ',
    lower: 'ａｂｃｄｅｆｇｈｉｊｋｌｍｎｏｐｑｒｓｔｕｖｗｘｙｚ',
    digits: '０１２３４５６７８９',
  },
};

function buildCharMap(def) {
  const map = new Map();
  const upperOut = [...def.upper];
  const lowerOut = [...def.lower];

  for (let i = 0; i < UPPER.length; i++) {
    map.set(UPPER[i], upperOut[i] ?? UPPER[i]);
  }
  for (let i = 0; i < LOWER.length; i++) {
    map.set(LOWER[i], lowerOut[i] ?? LOWER[i]);
  }
  if (def.digits) {
    const digitOut = [...def.digits];
    for (let i = 0; i < DIGITS.length; i++) {
      map.set(DIGITS[i], digitOut[i] ?? DIGITS[i]);
    }
  }
  return map;
}

const FONT_MAPS = Object.fromEntries(
  Object.entries(FONT_DEFS).map(([key, def]) => [key, buildCharMap(def)])
);

/**
 * Normalize a user-supplied style key (e.g. "Small Caps" -> "smallcaps").
 */
export function normalizeStyle(style = '') {
  return String(style).trim().toLowerCase().replace(/[\s_-]+/g, '');
}

export function isValidFont(style) {
  return normalizeStyle(style) in FONT_MAPS;
}

export function getFontList() {
  return Object.entries(FONT_DEFS).map(([key, def]) => ({
    key,
    name: def.name,
  }));
}

/**
 * Convert text into the selected font style.
 * By default, URLs (http/https) and @mentions are left untouched so links stay clickable.
 */
export function applyFont(text, style = 'normal', { preserveTokens = true } = {}) {
  const input = String(text ?? '');
  const key = normalizeStyle(style);
  const charMap = FONT_MAPS[key];

  if (!charMap || key === 'normal') return input;

  const transformSegment = (segment) =>
    [...segment].map((ch) => charMap.get(ch) ?? ch).join('');

  if (!preserveTokens) {
    return transformSegment(input);
  }

  // Keep URLs and @mentions unchanged
  const tokenRegex = /(https?:\/\/\S+|@\d+)/g;
  return input
    .split(tokenRegex)
    .map((part, idx) => (idx % 2 === 1 ? part : transformSegment(part)))
    .join('');
}

/**
 * Generate a formatted preview list of all available fonts.
 */
export function previewFonts(sample = 'JOEL-XMD Bot 123') {
  return getFontList()
    .map(({ key }, i) => `${i + 1}. *${key}* → ${applyFont(sample, key)}`)
    .join('\n');
}

// --- Persistent user / default font preference storage ---

const STORE_PATH = path.resolve('data', 'fonts.json');

function readStore() {
  try {
    if (!fs.existsSync(STORE_PATH)) {
      return { defaultFont: 'smallcaps', users: {} };
    }
    const parsed = JSON.parse(fs.readFileSync(STORE_PATH, 'utf8'));
    return {
      defaultFont: isValidFont(parsed.defaultFont) ? normalizeStyle(parsed.defaultFont) : 'smallcaps',
      users: parsed.users && typeof parsed.users === 'object' ? parsed.users : {},
    };
  } catch {
    return { defaultFont: 'smallcaps', users: {} };
  }
}

function writeStore(data) {
  fs.mkdirSync(path.dirname(STORE_PATH), { recursive: true });
  fs.writeFileSync(STORE_PATH, JSON.stringify(data, null, 2), 'utf8');
}

export function getDefaultFont() {
  return readStore().defaultFont;
}

export function setDefaultFont(style) {
  const key = normalizeStyle(style);
  if (!isValidFont(key)) return false;
  const store = readStore();
  store.defaultFont = key;
  writeStore(store);
  return true;
}

export function getUserFont(jid) {
  const store = readStore();
  const userStyle = jid ? store.users[jid] : null;
  return userStyle && isValidFont(userStyle) ? userStyle : store.defaultFont;
}

export function setUserFont(jid, style) {
  const key = normalizeStyle(style);
  if (!jid || !isValidFont(key)) return false;
  const store = readStore();
  store.users[jid] = key;
  writeStore(store);
  return true;
}

export function formatForUser(jid, text, options) {
  return applyFont(text, getUserFont(jid), options);
    }
