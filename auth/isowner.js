export const GLOBAL_OWNERS = ['255781144539', '255767885699'];

export function getGlobalOwners(extraOwners = []) {
  const combined = [...GLOBAL_OWNERS, ...extraOwners];
  return combined
    .map((num) => String(num || '').replace(/\D/g, ''))
    .filter(Boolean);
}

export function isBotOwner({
  fromMe = false,
  sender = '',
  altJid = '',
  ownerNumber = '',
  botId = '',
  extraOwners = []
} = {}) {
  if (fromMe) return true;

  const senderDigits = String(sender || '').split(':')[0].split('@')[0].replace(/\D/g, '');
  const altDigits = String(altJid || '').split(':')[0].split('@')[0].replace(/\D/g, '');
  const ownerDigits = String(ownerNumber || '').replace(/\D/g, '');
  const botDigits = String(botId || '').split(':')[0].split('@')[0].replace(/\D/g, '');

  const ownersSet = new Set([
    ...getGlobalOwners(extraOwners),
    ...(ownerDigits ? [ownerDigits] : []),
    ...(botDigits ? [botDigits] : [])
  ]);

  return (
    (senderDigits && ownersSet.has(senderDigits)) ||
    (altDigits && ownersSet.has(altDigits))
  );
     }
