/**
 * Saved progression (localStorage): unlocked levels and best result per level.
 * Never reset by replaying a level; only improved.
 */
export interface LevelRecord {
  biscuits: number;
  total: number;
  /** Best time (s). */
  time: number;
  /** Driving levels: most protesters cleared off the road. */
  enemies?: number;
}

interface SaveData {
  unlocked: string[];
  best: Record<string, LevelRecord>;
}

const KEY = 'gh_progress_v1';

function load(): SaveData {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) {
      const d = JSON.parse(raw) as Partial<SaveData>;
      return { unlocked: Array.isArray(d.unlocked) ? d.unlocked : [], best: d.best ?? {} };
    }
  } catch {
    /* corrupted or unavailable storage: start fresh */
  }
  return { unlocked: [], best: {} };
}

function save(d: SaveData): void {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* ignore (private mode…) */
  }
}

export const Progress = {
  isUnlocked(levelId: string, firstLevel: string): boolean {
    return levelId === firstLevel || load().unlocked.includes(levelId);
  },

  unlock(levelId: string): void {
    const d = load();
    if (!d.unlocked.includes(levelId)) d.unlocked.push(levelId);
    save(d);
  },

  best(levelId: string): LevelRecord | undefined {
    return load().best[levelId];
  },

  /** Records a finished level (keeps the best biscuit count and the best time) and unlocks the next one. */
  complete(levelId: string, r: LevelRecord, next?: string): void {
    const d = load();
    const prev = d.best[levelId];
    d.best[levelId] = {
      biscuits: Math.max(prev?.biscuits ?? 0, r.biscuits),
      total: r.total,
      time: prev ? Math.min(prev.time, r.time) : r.time,
      ...(r.enemies !== undefined ? { enemies: Math.max(prev?.enemies ?? 0, r.enemies) } : {}),
    };
    if (!d.unlocked.includes(levelId)) d.unlocked.push(levelId);
    if (next && !d.unlocked.includes(next)) d.unlocked.push(next);
    save(d);
  },
};
