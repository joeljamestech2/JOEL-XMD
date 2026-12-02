import fs from 'fs';
import path from 'path';
import { File as MegaFile } from 'megajs';
import config from './config.js';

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

  // Support base64 fallback format: JOEL-XMD~b64:...
  if (raw.includes('~b64:')) {
    const b64 = raw.split('~b64:')[1];
    const buffer = Buffer.from(b64, 'base64');
    JSON.parse(buffer.toString('utf8'));
    fs.writeFileSync(credsPath, buffer);
    console.log('[SESSION] Restored creds.json from Base64 SESSION_ID.');
    return true;
  }

  // Support MEGA format: JOEL-XMD~<id>#<key> or full mega.nz link
  const megaUrl = raw.startsWith('http')
    ? raw
    : `https://mega.nz/file/${raw.includes('~') ? raw.split('~')[1] : raw}`;

  console.log('[SESSION] Downloading session from MEGA...');
  const file = MegaFile.fromURL(megaUrl);
  await file.loadAttributes();
  const buffer = await file.downloadBuffer();
  JSON.parse(buffer.toString('utf8'));
  fs.writeFileSync(credsPath, buffer);
  console.log('[SESSION] Restored creds.json from MEGA SESSION_ID!');
  return true;
}
