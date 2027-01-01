import fs from 'fs';
import path from 'path';

function parseBool(val, fallback = false) {
  if (val === undefined || val === null || val === '') return fallback;
  if (typeof val === 'boolean') return val;
  return ['true', '1', 'yes', 'on'].includes(String(val).trim().toLowerCase());
}

const config = {
  // Core Bot Identity
  BOT_NAME: process.env.BOT_NAME || 'JOEL-XMD',
  DEVELOPER: process.env.DEVELOPER || 'joeljamestech',
  OWNER_NUMBER: process.env.OWNER_NUMBER || '255781144539',
  PAIRING_NUMBER: process.env.PAIRING_NUMBER || '',
  REPO_URL: process.env.REPO_URL || 'https://github.com/joeljamestech2/JOEL-XMD',

  // Session & Execution
  SESSION_ID: process.env.SESSION_ID || 'JOEL-XMD~eyJub2lzZUtleSI6eyJwcml2YXRlIjp7InR5cGUiOiJCdWZmZXIiLCJkYXRhIjoib0JsTXRDYi9uWnd2dUVTRWpGbDB6eXlFYVhkOW1SczFBOGREZlZoSnRtND0ifSwicHVibGljIjp7InR5cGUiOiJCdWZmZXIiLCJkYXRhIjoieHNiOWpMMzBLNlpyWjNRb0FGTERLQkY5MzRJMUljRXlJM3JWYnJERlluYz0ifX0sInBhaXJpbmdFcGhlbWVyYWxLZXlQYWlyIjp7InByaXZhdGUiOnsidHlwZSI6IkJ1ZmZlciIsImRhdGEiOiJRRkJJa2N1ZHZUcTVCQVhOajdSNWk0ajl1dGltcURYLzcvLytjRUpkbkdNPSJ9LCJwdWJsaWMiOnsidHlwZSI6IkJ1ZmZlciIsImRhdGEiOiJuY2VvalkwM3ZaVURXbVhzd3dnUTF3YTRnMVo2T0drVDl4UWdNUzZNWERJPSJ9fSwic2lnbmVkSWRlbnRpdHlLZXkiOnsicHJpdmF0ZSI6eyJ0eXBlIjoiQnVmZmVyIiwiZGF0YSI6IjhNT1JUZlhSZWNsTzJVRmVQQ0dBVHArWktjYmlFVjAvUXNIdFg5KzJDMjg9In0sInB1YmxpYyI6eyJ0eXBlIjoiQnVmZmVyIiwiZGF0YSI6Iit4VGM0VWZjQWg0bkpSd0FBSnNhWW43Y0xaY1V3SUU3bngyRXRrbHh0VG89In19LCJzaWduZWRQcmVLZXkiOnsia2V5UGFpciI6eyJwcml2YXRlIjp7InR5cGUiOiJCdWZmZXIiLCJkYXRhIjoia05OM3ZGOEZwR25lV2pINmtrUy9ST0xzWDc5VUxTN1M1VkRZRllVaVlFRT0ifSwicHVibGljIjp7InR5cGUiOiJCdWZmZXIiLCJkYXRhIjoiYkFKa296L01oUkhNemZYUTV2akRENDZPSXc4UzJuaG1nOXoyS3VlaTZSUT0ifX0sInNpZ25hdHVyZSI6eyJ0eXBlIjoiQnVmZmVyIiwiZGF0YSI6ImxzZm5PK0RVV1ByYzlsKzdwNnNiVjJsTFptUTdMZ2lNM3Rxdnc2WU9nZUI3QjVxenoyUk4vcnA2Y1FvYXZkaFB0T2xCQ1BZMW1zUkhrMVZvRHpWM2hBPT0ifSwia2V5SWQiOjF9LCJyZWdpc3RyYXRpb25JZCI6NjgsImFkdlNlY3JldEtleSI6Ink4TlNTeUk2cmJsdFFuOW9LS1RHck96bE84VVpLci8rTVR4ZG9Hd1lSRGc9IiwicHJvY2Vzc2VkSGlzdG9yeU1lc3NhZ2VzIjpbeyJrZXkiOnsicmVtb3RlSmlkIjoiMjAxMTk0MjE5NzkwNDU2QGxpZCIsImZyb21NZSI6dHJ1ZSwiaWQiOiJBNUNBRTdBRjMwQzA2QzI0MDg4RjZGNTE3RkYyNDg2RiIsInBhcnRpY2lwYW50IjoiIiwiYWRkcmVzc2luZ01vZGUiOiJsaWQifSwibWVzc2FnZVRpbWVzdGFtcCI6MTc5ODgxMDAxMX0seyJrZXkiOnsicmVtb3RlSmlkIjoiMjAxMTk0MjE5NzkwNDU2QGxpZCIsImZyb21NZSI6dHJ1ZSwiaWQiOiJBNURDODk3RjZBNTRBMTFGQkI4QkNFODQyNTlBNEEyOCIsInBhcnRpY2lwYW50IjoiIiwiYWRkcmVzc2luZ01vZGUiOiJsaWQifSwibWVzc2FnZVRpbWVzdGFtcCI6MTc5ODgxMDAxMn0seyJrZXkiOnsicmVtb3RlSmlkIjoiMjAxMTk0MjE5NzkwNDU2QGxpZCIsImZyb21NZSI6dHJ1ZSwiaWQiOiJBNTgxQjNGQTBGQzA0RDczRkNFMUNGMEFDMEU0MTUyMyIsInBhcnRpY2lwYW50IjoiIiwiYWRkcmVzc2luZ01vZGUiOiJsaWQifSwibWVzc2FnZVRpbWVzdGFtcCI6MTc5ODgxMDAxMn0seyJrZXkiOnsicmVtb3RlSmlkIjoiMjAxMTk0MjE5NzkwNDU2QGxpZCIsImZyb21NZSI6dHJ1ZSwiaWQiOiJBNTQ5RDRFOUVCODkyQUIzMTUzRENGNTM2REQyQjA5RSIsInBhcnRpY2lwYW50IjoiIiwiYWRkcmVzc2luZ01vZGUiOiJsaWQifSwibWVzc2FnZVRpbWVzdGFtcCI6MTc5ODgxMDAxM31dLCJuZXh0UHJlS2V5SWQiOjgxMywiZmlyc3RVbnVwbG9hZGVkUHJlS2V5SWQiOjgxMywiYWNjb3VudFN5bmNDb3VudGVyIjoxLCJhY2NvdW50U2V0dGluZ3MiOnsidW5hcmNoaXZlQ2hhdHMiOmZhbHNlfSwicmVnaXN0ZXJlZCI6dHJ1ZSwicGFpcmluZ0NvZGUiOiJYUTYzRTRMQiIsIm1lIjp7ImlkIjoiMjU1NzQ4NjQyNjgxOjNAcy53aGF0c2FwcC5uZXQiLCJuYW1lIjoicmFzdGFkZWNvbmNhdmUiLCJsaWQiOiIyMDExOTQyMTk3OTA0NTY6M0BsaWQifSwiYWNjb3VudCI6eyJkZXRhaWxzIjoiQ0tDWTJlQUJFSS9UM3RrR0dBRWdBQ2dBIiwiYWNjb3VudFNpZ25hdHVyZUtleSI6IjJWc0FGY3ZRTTFXc0pzbzNSVnpaUkRnWXNpUHJITC93ckxPRXRQdnRraFE9IiwiYWNjb3VudFNpZ25hdHVyZSI6IjVvb0J5Wnd4NnJMdTBMTWMyUnFabUdYV044OEFmWXBOeExUcWRadll0YSt1dG0zTDhZdkZPS3hudzVGZFZhUGJacjdsWmF2aGR2TTZNRzdwN3hrSERBPT0iLCJkZXZpY2VTaWduYXR1cmUiOiJWUnpLZm9PWTVnbHlYeUIvcWRuNzFOb3puejNubmhEaTBMdE83cVNGb0JuNmt5UGlHWXIyUFlsNWp0MEhrTGVrOG1xZmxLSW4wRFcxWDFJVk95SFdnUT09In0sInNpZ25hbElkZW50aXRpZXMiOlt7ImlkZW50aWZpZXIiOnsibmFtZSI6IjIwMTE5NDIxOTc5MDQ1NjozQGxpZCIsImRldmljZUlkIjowfSwiaWRlbnRpZmllcktleSI6eyJ0eXBlIjoiQnVmZmVyIiwiZGF0YSI6IkJkbGJBQlhMMEROVnJDYktOMFZjMlVRNEdMSWo2eHkvOEt5emhMVDc3WklVIn19XSwicGxhdGZvcm0iOiJzbWJhIiwicm91dGluZ0luZm8iOnsidHlwZSI6IkJ1ZmZlciIsImRhdGEiOiJDQklJQ0FnRiJ9LCJsYXN0QWNjb3VudFN5bmNUaW1lc3RhbXAiOjE3OTg4MTAwMDcsImxhc3RQcm9wSGFzaCI6IjN1Y2RiNCIsIm15QXBwU3RhdGVLZXlJZCI6IkFBQUFBRkdzIn0=',
  SESSION_DIR: path.resolve(process.cwd(), process.env.SESSION_DIR || 'session'),
  PREFIX: process.env.PREFIX || '.',
  MODE: (process.env.MODE || 'public').toLowerCase(), // 'public' | 'private'

  // Presence & Call Automation
  PRESENCE: (process.env.PRESENCE || 'online').toLowerCase(), // 'online' | 'typing' | 'recording' | ''
  AUTO_REJECT_CALL: parseBool(process.env.AUTO_REJECT_CALL, false),

  // Message Read & Status Automation
  READ_MESSAGE: parseBool(process.env.READ_MESSAGE, false),
  AUTO_STATUS_SEEN: parseBool(process.env.AUTO_STATUS_SEEN ?? process.env.AUTO_STATUS_VIEW, true),
  AUTO_STATUS_VIEW: parseBool(process.env.AUTO_STATUS_VIEW ?? process.env.AUTO_STATUS_SEEN, true),
  AUTO_STATUS_REACT: parseBool(process.env.AUTO_STATUS_REACT, true),
  AUTO_STATUS_REACT_EMOJI: process.env.AUTO_STATUS_REACT_EMOJI || '🐶', // leave '' for random status emoji
  AUTO_STATUS_REPLY: parseBool(process.env.AUTO_STATUS_REPLY, false),
  AUTO_STATUS_MSG: process.env.AUTO_STATUS_MSG || 'Status viewed by JOEL-XMD!',

  // Public & Custom Message Reactions
  AUTO_REACT: parseBool(process.env.AUTO_REACT, false),
  CUSTOM_REACT: parseBool(process.env.CUSTOM_REACT, false),
  CUSTOM_REACT_EMOJIS: process.env.CUSTOM_REACT_EMOJIS || '🥲,😂,👍🏻,🙂,😔'
};

export default config;
