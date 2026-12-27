import { db } from './db';

const CLEANUP_KEY = 'batalha_factory_cleanup_v9';

/**
 * Cleans up legacy factory_* blobs previously downloaded into IndexedDB (v1..v8).
 * Native beats are now streamed directly on demand from /beats/*.opus via beatsCatalog.json.
 */
export async function seedFactoryBeats(): Promise<void> {
  if (localStorage.getItem(CLEANUP_KEY)) return;

  try {
    const legacyIds = await db.beats
      .filter(b => b.id.startsWith('factory_'))
      .primaryKeys();

    if (legacyIds.length > 0) {
      await db.beats.bulkDelete(legacyIds);
      console.info(`[BATALHA] Removidos ${legacyIds.length} blobs legados do IndexedDB.`);
    }
    localStorage.setItem(CLEANUP_KEY, '1');
  } catch (err) {
    console.warn('[BATALHA] Limpeza de beats legados falhou:', err);
  }
}
