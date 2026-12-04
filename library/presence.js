import { isFlagEnabled } from './statusAutomation.js';

let presenceInterval = null;

export function getPresenceMode(config) {
  return String(process.env.PRESENCE || config.PRESENCE || '').trim().toLowerCase();
}

export function isAutoRejectCallEnabled(config) {
  return isFlagEnabled(process.env.AUTO_REJECT_CALL, config.AUTO_REJECT_CALL, false);
}

export async function startOnlineHeartbeat(sock, config) {
  stopOnlineHeartbeat();

  const activePresence = getPresenceMode(config);
  if (!['online', 'typing', 'recording'].includes(activePresence)) return;

  try {
    await sock.sendPresenceUpdate('available');
  } catch {
    // Ignore transient presence errors
  }

  presenceInterval = setInterval(async () => {
    const currentMode = getPresenceMode(config);
    if (['online', 'typing', 'recording'].includes(currentMode)) {
      try {
        await sock.sendPresenceUpdate('available');
      } catch {
        // Ignore transient presence errors
      }
    }
  }, 25000);
}

export function stopOnlineHeartbeat() {
  if (presenceInterval) {
    clearInterval(presenceInterval);
    presenceInterval = null;
  }
}

export async function applyChatPresence(sock, jid, config) {
  const mode = getPresenceMode(config);
  if (!mode || !jid || jid === 'status@broadcast' || jid.endsWith('@newsletter')) return;

  try {
    if (mode === 'online') {
      await sock.sendPresenceUpdate('available');
    } else if (mode === 'typing') {
      await sock.sendPresenceUpdate('available');
      await sock.sendPresenceUpdate('composing', jid);
    } else if (mode === 'recording') {
      await sock.sendPresenceUpdate('available');
      await sock.sendPresenceUpdate('recording', jid);
    }
  } catch {
    // Ignore transient presence errors
  }
}

export async function handleIncomingCalls(sock, calls, config) {
  if (!isAutoRejectCallEnabled(config)) return;

  for (const call of calls) {
    if (call.status === 'offer') {
      console.log(`[CALL] Incoming call from ${call.from}, rejecting automatically.`);
      try {
        if (typeof sock.rejectCall === 'function') {
          await sock.rejectCall(call.id, call.from);
        }
        await sock.sendMessage(call.from, {
          text: `_Calls are automatically declined by *${config.BOT_NAME}*._`
        });
      } catch (e) {
        console.error('[CALL REJECT ERROR]', e);
      }
    }
  }
      }
