export const BOTNAME = 'JOEL-XMD-BOT';

export function checkAntiClone(currentBotName) {
  const normalizedCurrent = String(currentBotName ?? '').trim();

  if (normalizedCurrent !== BOTNAME) {
    console.error('you are cloning joel xmd bot without giving credits');
    console.error('deployment crashed ask the script developer before cloning th repo dev num 255781144539');
    process.exit(1);
  }
}
