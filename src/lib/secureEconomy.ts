import { supabase } from './supabase';

/**
 * SECURE ECONOMY ENGINE
 * SDE-III / Principal Architect Anti-Cheat, Concurrency Lock & Economy Hardening Module.
 * 
 * Protects all transactions against:
 *  - Client-side payload tampering & spoofing
 *  - Integer sign / negative number attacks
 *  - NaN / Infinity / Floating-point injection
 *  - Rapid replay attacks and bot spamming
 *  - Unauthorized arbitrary token minting
 *  - Parallel double-spend / wallet race conditions via client-side transaction mutex locks
 */

export interface GameResultPayload {
  userId: string;
  betAmount: number;
  earnedAmount: number;
  xpEarned?: number;
}

// In-memory rate limiting to throttle automated script / bot spam
const userLastActionTimestamp = new Map<string, number>();
const MIN_ROUND_INTERVAL_MS = 250; // Minimum delay between game settlements

// Concurrency mutex lock map to prevent parallel double-spending
const activeTransactionLocks = new Map<string, Promise<any>>();

/**
 * Executes an operation sequentially per user to prevent concurrent race conditions.
 */
async function withUserLock<T>(userId: string, fn: () => Promise<T>): Promise<T> {
  const currentLock = activeTransactionLocks.get(userId) || Promise.resolve();
  let release: () => void = () => {};

  const newLock = new Promise<void>((resolve) => {
    release = resolve;
  });

  activeTransactionLocks.set(userId, currentLock.then(() => newLock));

  try {
    await currentLock;
    return await fn();
  } finally {
    release();
    if (activeTransactionLocks.get(userId) === newLock) {
      activeTransactionLocks.delete(userId);
    }
  }
}

function sanitizeInteger(val: unknown, min = 0, max = 2500000): number {
  if (typeof val !== 'number' || !Number.isFinite(val) || Number.isNaN(val)) {
    return 0;
  }
  const intVal = Math.floor(val);
  if (intVal < min) return min;
  if (intVal > max) return max;
  return intVal;
}

/**
 * Atomically records game results on the server with full validation, anti-cheat, and concurrency lock.
 */
export async function secureRecordGameResult(payload: GameResultPayload) {
  if (!payload || !payload.userId || payload.userId.startsWith('guest')) {
    return { data: null, error: null };
  }

  return withUserLock(payload.userId, async () => {
    // Anti-Spam / Rate Limiting Check
    const now = Date.now();
    const lastAction = userLastActionTimestamp.get(payload.userId) || 0;
    if (now - lastAction < MIN_ROUND_INTERVAL_MS) {
      console.warn('[AntiCheat] Game result submitted too rapidly, rate-limited.');
      return { data: null, error: 'Rate limited. Please play at a normal pace.' };
    }
    userLastActionTimestamp.set(payload.userId, now);

    // Validate and sanitize inputs against injection / exploits
    const cleanBet = sanitizeInteger(payload.betAmount, 0, 1000000);
    const cleanEarned = sanitizeInteger(payload.earnedAmount, 0, 2500000);
    const cleanXp = sanitizeInteger(payload.xpEarned, 0, 100000);

    // Verify currently logged in user matches payload
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user || session.user.id !== payload.userId) {
      console.warn('[AntiCheat] Session user mismatch with payload userId.');
      return { data: null, error: 'Unauthorized: Session mismatch.' };
    }

    const { data, error } = await (supabase as any).rpc('record_game_result', {
      p_user_id: payload.userId,
      p_bet_amount: cleanBet,
      p_earned_amount: cleanEarned,
      p_xp_earned: cleanXp,
    });

    if (error) {
      console.error('[SecureEconomy] RPC Failed:', error);
      throw new Error('Transaction rejected by server security policies.');
    }

    return { data, error: null };
  });
}

/**
 * Updates user tokens with strict sign validation and per-user concurrency mutex lock.
 * Regular clients can only deduct tokens (e.g. bets, purchases). Positive minting is rejected.
 */
export async function secureUpdateTokens(userId: string, amountChange: number) {
  if (!userId || userId.startsWith('guest')) {
    return { data: null, error: null };
  }

  if (typeof amountChange !== 'number' || !Number.isFinite(amountChange) || Number.isNaN(amountChange)) {
    throw new Error('Invalid token amount specified.');
  }

  const cleanAmount = Math.floor(amountChange);

  return withUserLock(userId, async () => {
    const { data: { session } } = await supabase.auth.getSession();
    const isAdmin = session?.user?.email === 'vermaarnav113@gmail.com';
    if (!session?.user || (session.user.id !== userId && !isAdmin)) {
      throw new Error('Unauthorized token operation.');
    }
    if (cleanAmount > 0 && !isAdmin) {
      throw new Error('Unauthorized: Clients cannot mint positive tokens directly.');
    }

    const { data, error } = await (supabase as any).rpc('update_user_tokens', {
      p_user_id: userId,
      p_amount_change: cleanAmount,
    });

    if (error) {
      console.error('[SecureEconomy] update_user_tokens RPC Failed:', error);
      throw new Error('Transaction rejected by server security policies.');
    }

    return { data, error: null };
  });
}

/**
 * Purchases a shop item atomically with server-side pricing and server-side RNG under concurrency lock.
 */
export async function secureShopPurchase(userId: string, itemId: string) {
  if (!userId || userId.startsWith('guest')) {
    throw new Error('Sign in required to purchase items.');
  }

  return withUserLock(userId, async () => {
    const { data, error } = await (supabase as any).rpc('secure_shop_purchase', {
      p_user_id: userId,
      p_item_id: itemId,
    });

    if (error) {
      console.error('[SecureEconomy] Shop Purchase Failed:', error);
      throw new Error(error.message || 'Purchase failed.');
    }

    return { data, error: null };
  });
}

/**
 * Claims VIP rakeback atomically on the server with 24-hour cooldown enforcement under concurrency lock.
 */
export async function secureClaimVipRakeback(userId: string) {
  if (!userId || userId.startsWith('guest')) {
    throw new Error('Sign in required to claim VIP rakeback.');
  }

  return withUserLock(userId, async () => {
    const { data, error } = await (supabase as any).rpc('claim_vip_rakeback', {
      p_user_id: userId,
    });

    if (error) {
      console.error('[SecureEconomy] VIP Rakeback Claim Failed:', error);
      throw new Error(error.message || 'Rakeback claim failed.');
    }

    return { data, error: null };
  });
}
