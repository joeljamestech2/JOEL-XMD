import fs from 'fs';
import path from 'path';
import { File as MegaFile } from 'megajs';
import config from './../config.js';

function writeDecodedSession(sessionDir, rawBuffer) {
  const parsed = JSON.parse(rawBuffer.toString('utf8'));
  const credsPath = path.join(sessionDir, 'creds.json');

  // If the payload is a multi-file session bundle (e.g., { "creds.json": {...}, "pre-key-1.json": {...} })
  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed) && parsed['creds.json']) {
    let writtenCount = 0;
    for (const [filename, content] of Object.entries(parsed)) {
      const safeName = path.basename(filename);
      if (!safeName.endsWith('.json')) continue;
      const targetPath = path.join(sessionDir, safeName);
      const dataToWrite = typeof content === 'string' ? content : JSON.stringify(content, null, 2);
      fs.writeFileSync(targetPath, dataToWrite, 'utf8');
      writtenCount += 1;
    }
    return { mode: 'bundle', count: writtenCount };
  }

  // Otherwise treat it as a single creds.json object
  fs.writeFileSync(credsPath, JSON.stringify(parsed, null, 2), 'utf8');
  return { mode: 'creds-only', count: 1 };
}

function extractBase64Payload(raw) {
  if (raw.includes('~b64:')) {
    return raw.split('~b64:')[1].trim();
  }
  if (raw.startsWith('JOEL-XMD~')) {
    const afterPrefix = raw.slice('JOEL-XMD~'.length).trim();
    // MEGA links contain '#' or '/' without base64 padding/JSON structure
    if (!afterPrefix.includes('#') && !afterPrefix.startsWith('http')) {
      try {
        const testDecode = Buffer.from(afterPrefix, 'base64').toString('utf8').trim();
        if (testDecode.startsWith('{')) {
          return afterPrefix;
        }
      } catch {
        // Not base64; treat as MEGA ID
      }
    }
  }
  return null;
}

export async function restoreSession() {
  if (!fs.existsSync(config.SESSION_DIR)) {
    fs.mkdirSync(config.SESSION_DIR, { recursive: true });
  }

  const credsPath = path.join(config.SESSION_DIR, 'creds.json');
  if (fs.existsSync(credsPath)) {
    return true;
  }

  if (!config.SESSION_ID) {
    throw new Error('SESSION_ID is missing! Generate one from the Render pairing site and set SESSION_ID in Heroku Config Vars.');
  }

  const raw = config.SESSION_ID.trim();
  const b64Payload = extractBase64Payload(raw);

  // 1. Base64 format (JOEL-XMD~b64:... or JOEL-XMD~<base64>)
  if (b64Payload) {
    const buffer = Buffer.from(b64Payload, 'base64');
    const info = writeDecodedSession(config.SESSION_DIR, buffer);
    console.log(`[SESSION] Restored ${info.count} session file(s) (${info.mode}) from Base64 SESSION_ID.`);
    return true;
  }

  // 2. MEGA format: JOEL-XMD~<id>#<key> or full mega.nz link
  const megaUrl = raw.startsWith('http')
    ? raw
    : `https://mega.nz/file/${raw.includes('~') ? raw.split('~')[1] : raw}`;

  console.log('[SESSION] Downloading session from MEGA...');
  const file = MegaFile.fromURL(megaUrl);
  await file.loadAttributes();
  const buffer = await file.downloadBuffer();
  const info = writeDecodedSession(config.SESSION_DIR, buffer);
  console.log(`[SESSION] Restored ${info.count} session file(s) (${info.mode}) from MEGA SESSION_ID!`);
  return true;
    }
