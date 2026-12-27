import { useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import type { Beat, BeatCategory } from '../types';
import catalogData from '../../data/beatsCatalog.json';

interface RawCatalogEntry {
  id: string;
  title: string;
  category: string;
  tags: string[];
  file: string;
}

export const BEAT_CATEGORIES: readonly ('Todos' | BeatCategory)[] = [
  'Todos',
  'Batalhas',
  'Racionais & Nacional',
  'Boom Bap & Clássicos',
  'Trap',
  'Drill & Funk',
  'Meus Beats',
];

function resolveAssetPath(filePath: string): string {
  const baseUrl = import.meta.env.BASE_URL || '/';
  const normalizedBase = baseUrl.endsWith('/') ? baseUrl.slice(0, -1) : baseUrl;
  return `${normalizedBase}${filePath.startsWith('/') ? filePath : `/${filePath}`}`;
}

export const FACTORY_BEATS: Beat[] = (catalogData as RawCatalogEntry[]).map((entry, idx) => ({
  id: `catalog_${entry.id}`,
  name: entry.title,
  filename: entry.file,
  category: entry.category as BeatCategory,
  tags: entry.tags,
  duration: 0,
  createdAt: idx,
  audioUrl: resolveAssetPath(entry.file),
  isFactory: true,
}));

export function createBeatAudioSource(beat: Beat): { src: string; revoke?: () => void } {
  if (beat.audioUrl) {
    return { src: beat.audioUrl };
  }
  if (beat.audioData) {
    const objectUrl = URL.createObjectURL(beat.audioData);
    return {
      src: objectUrl,
      revoke: () => URL.revokeObjectURL(objectUrl),
    };
  }
  return { src: resolveAssetPath(beat.filename) };
}

export function useBeatsCatalog() {
  const dbBeats = useLiveQuery(() => db.beats.toArray(), []);

  const customBeats = useMemo<Beat[]>(() => {
    if (!dbBeats) return [];
    return dbBeats
      .filter(b => !b.id.startsWith('factory_'))
      .sort((a, b) => b.createdAt - a.createdAt)
      .map(b => ({
        ...b,
        category: b.category || 'Meus Beats',
        isFactory: false,
      }));
  }, [dbBeats]);

  const beats = useMemo<Beat[]>(() => {
    return [...customBeats, ...FACTORY_BEATS];
  }, [customBeats]);

  return {
    beats,
    customBeats,
    factoryBeats: FACTORY_BEATS,
  };
}
