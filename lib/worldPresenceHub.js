import Presence from '@/models/Presence';
import User from '@/models/User';
import { connectDB } from '@/lib/db';

// Ensure singleton instance across Next.js dev server reloads
const globalHub = globalThis.__WORLD_PRESENCE_HUB__ || {
  subscribers: new Set(),
  userCache: new Map(),
};

globalThis.__WORLD_PRESENCE_HUB__ = globalHub;

/**
 * Invalidate or update cached user info when profile changes
 */
export function invalidateUserCache(userId, newUsername = null) {
  const idStr = userId.toString();
  if (newUsername) {
    const raw = String(newUsername).trim();
    const formatted = raw.charAt(0).toUpperCase() + raw.slice(1);
    const existing = globalHub.userCache.get(idStr);
    globalHub.userCache.set(idStr, {
      email: existing?.email || '',
      name: formatted,
    });
  } else {
    globalHub.userCache.delete(idStr);
  }
}

/**
 * Format user display name from username or email handle
 */
export function formatDisplayName(user) {
  if (!user) return 'Villager';
  const raw = user.username || user.email?.split('@')[0] || 'Villager';
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/**
 * Get cached or DB user info
 */
async function getUserInfo(userId) {
  const userIdStr = userId.toString();
  if (globalHub.userCache.has(userIdStr)) {
    return globalHub.userCache.get(userIdStr);
  }
  try {
    await connectDB();
    const user = await User.findById(userId).select('email username');
    if (user) {
      const info = {
        email: user.email || '',
        name: formatDisplayName(user),
      };
      globalHub.userCache.set(userIdStr, info);
      return info;
    }
  } catch (err) {
    console.error('[WorldPresenceHub] Failed to get user info:', err);
  }
  return { email: '', name: 'Villager' };
}

/**
 * Send an SSE event payload to all connected subscribers (optionally excluding a specific userId)
 */
function broadcast(payload, excludeUserId = null) {
  const excludeStr = excludeUserId ? excludeUserId.toString() : null;
  const data = `data: ${JSON.stringify(payload)}\n\n`;
  for (const res of globalHub.subscribers) {
    if (excludeStr && res.userId && res.userId === excludeStr) {
      continue;
    }
    try {
      if (res.writable && !res.writableEnded) {
        res.write(data);
      } else {
        globalHub.subscribers.delete(res);
      }
    } catch {
      globalHub.subscribers.delete(res);
    }
  }
}

// Presence is shared by every API instance. Each sample is committed before
// acknowledging it, so a following request can safely use another instance.
export async function getActivePlayers(excludeUserId = null) {
  await connectDB();
  const filter = { lastSeen: { $gte: new Date(Date.now() - 20000) } };
  if (excludeUserId) filter.userId = { $ne: excludeUserId };
  const players = await Presence.find(filter).lean();
  return players.map(({ userId, name, email, characterId, x, y, dir, walking, lastSeen }) => ({
    id: String(userId), name, email, characterId, x, y, dir, walking,
    timestamp: new Date(lastSeen).getTime(),
  }));
}

export async function updatePlayerPresence(userId, data = {}) {
  await connectDB();
  const info = await getUserInfo(userId);
  const sample = { ...info, lastSeen: new Date(), walking: Boolean(data.walking) };
  for (const key of ['x', 'y', 'dir']) {
    if (Number.isFinite(data[key])) sample[key] = Math.round(data[key]);
  }
  if (data.characterId) sample.characterId = data.characterId;
  const player = await Presence.findOneAndUpdate(
    { userId }, { $set: sample }, { upsert: true, returnDocument: 'after' }
  ).lean();
  const { name, email, characterId, x, y, dir, walking } = player;
  const snapshot = {
    id: String(userId), name, email, characterId, x, y, dir, walking,
    timestamp: sample.lastSeen.getTime(),
  };
  broadcast({ type: 'player_moved', player: snapshot }, userId);
  return snapshot;
}

export async function removePlayerPresence(userId) {
  await connectDB();
  await Presence.deleteOne({ userId });
  broadcast({ type: 'player_left', id: String(userId) }, userId);
}

/**
 * Register a client's SSE response stream
 */
export function registerSubscriber(userId, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    'Connection': 'keep-alive',
    'X-Accel-Buffering': 'no',
  });

  // Send immediate flush of headers
  if (typeof res.flushHeaders === 'function') res.flushHeaders();

  res.userId = userId ? userId.toString() : null;
  globalHub.subscribers.add(res);

  // Send initial list of all current active players
  getActivePlayers(userId).then((players) => {
    try {
      if (res.writable && !res.writableEnded) {
        res.write(`data: ${JSON.stringify({ type: 'sync', players })}\n\n`);
      }
    } catch {
      globalHub.subscribers.delete(res);
    }
  });

  // Keep-alive heartbeat comment ping every 15 seconds
  const pingInterval = setInterval(() => {
    try {
      if (res.writable && !res.writableEnded) {
        res.write(': ping\n\n');
      } else {
        clearInterval(pingInterval);
        globalHub.subscribers.delete(res);
      }
    } catch {
      clearInterval(pingInterval);
      globalHub.subscribers.delete(res);
    }
  }, 15000);

  res.on('close', () => {
    clearInterval(pingInterval);
    globalHub.subscribers.delete(res);
  });
}
