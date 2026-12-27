import { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { db } from '../core/db/db';
import { AudioManager } from '../core/engine/AudioManager';
import { useBeatsCatalog, createBeatAudioSource, BEAT_CATEGORIES } from '../core/hooks/useBeatsCatalog';
import type { Beat, BeatCategory } from '../core/types';

export function BeatsLibrary() {
  const navigate = useNavigate();
  const { beats } = useBeatsCatalog();

  const [search, setSearch] = useState('');
  const [activeCategory, setActiveCategory] = useState<'Todos' | BeatCategory>('Todos');
  const [uploadCategory, setUploadCategory] = useState<BeatCategory>('Meus Beats');
  const [playingId, setPlayingId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const revokeRef = useRef<(() => void) | null>(null);

  const stopPlayback = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (revokeRef.current) {
      revokeRef.current();
      revokeRef.current = null;
    }
    setPlayingId(null);
  };

  useEffect(() => {
    return () => stopPlayback();
  }, []);

  const togglePlay = (beat: Beat) => {
    if (playingId === beat.id) {
      stopPlayback();
      return;
    }
    stopPlayback();

    const source = createBeatAudioSource(beat);
    revokeRef.current = source.revoke ?? null;
    const audio = new Audio(source.src);
    audio.loop = true;
    AudioManager.register(audio);
    audio.onended = () => setPlayingId(null);
    audio.play().catch(() => {});
    audioRef.current = audio;
    setPlayingId(beat.id);
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      const id = `beat_${Date.now()}_${i}`;
      await db.beats.add({
        id,
        name: file.name.replace(/\.[^/.]+$/, ''),
        filename: file.name,
        category: uploadCategory,
        duration: 0,
        createdAt: Date.now() + i,
        audioData: file,
        isFactory: false,
      });
    }
    e.target.value = '';
  };

  const handleDelete = async (beat: Beat) => {
    if (beat.isFactory) return;
    if (confirm(`Remover "${beat.name}"?`)) {
      if (playingId === beat.id) stopPlayback();
      await db.beats.delete(beat.id);
    }
  };

  const filteredBeats = beats.filter(b => {
    const matchesCat = activeCategory === 'Todos' || b.category === activeCategory;
    const q = search.trim().toLowerCase();
    if (!q) return matchesCat;
    const hay = `${b.name} ${b.category || ''} ${(b.tags || []).join(' ')}`.toLowerCase();
    return matchesCat && hay.includes(q);
  });

  return (
    <div
      className="max-w-3xl mx-auto w-full p-4 md:p-8 pt-10 pb-24"
      style={{ color: 'var(--color-offwhite)' }}
    >
      <button
        onClick={() => navigate('/')}
        className="mb-6 text-sm font-display tracking-widest uppercase transition-colors"
        style={{ color: 'var(--color-gray)' }}
        onMouseEnter={e => ((e.currentTarget as HTMLElement).style.color = 'var(--color-offwhite)')}
        onMouseLeave={e => ((e.currentTarget as HTMLElement).style.color = 'var(--color-gray)')}
      >
        ← VOLTAR PARA HOME
      </button>

      <div
        className="flex flex-col md:flex-row md:items-end justify-between gap-2 mb-6 pb-4"
        style={{ borderBottom: '2px solid var(--color-acid)' }}
      >
        <h1 className="text-4xl md:text-5xl font-display uppercase" style={{ color: 'var(--color-acid)' }}>
          BIBLIOTECA DE BEATS
        </h1>
        <span className="font-display text-sm tracking-widest uppercase" style={{ color: 'var(--color-gray)' }}>
          {beats.length} BEATS PRONTOS
        </span>
      </div>

      {/* Upload Box */}
      <div className="mb-6 flex flex-col md:flex-row gap-3">
        <div
          className="flex-1 p-5 text-center transition-colors cursor-pointer relative"
          style={{ border: '2px dashed var(--color-gray)' }}
          onMouseEnter={e => ((e.currentTarget as HTMLElement).style.borderColor = 'var(--color-acid)')}
          onMouseLeave={e => ((e.currentTarget as HTMLElement).style.borderColor = 'var(--color-gray)')}
        >
          <input
            type="file"
            accept="audio/*"
            multiple
            onChange={handleUpload}
            className="absolute inset-0 opacity-0 cursor-pointer"
          />
          <div className="text-lg font-display uppercase" style={{ color: 'var(--color-offwhite)' }}>
            + IMPORTAR BEATS EXTRAS (MP3 / WAV / OPUS)
          </div>
          <div className="text-xs mt-1" style={{ color: 'var(--color-gray)' }}>
            Salvo localmente neste navegador (IndexedDB)
          </div>
        </div>

        <div className="flex flex-col justify-center gap-1 md:w-52">
          <label className="text-xs font-display uppercase tracking-wider" style={{ color: 'var(--color-gray)' }}>
            Categoria ao importar
          </label>
          <select
            value={uploadCategory}
            onChange={e => setUploadCategory(e.target.value as BeatCategory)}
            className="p-3 font-display text-sm uppercase outline-none"
            style={{
              backgroundColor: 'var(--color-background)',
              border: '2px solid var(--color-gray)',
              color: 'var(--color-offwhite)',
            }}
          >
            {BEAT_CATEGORIES.filter(c => c !== 'Todos').map(c => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Search + Random */}
      <div className="flex gap-2 mb-4">
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="BUSCAR BEAT, ALDEIA, COLISEU, RACIONAIS, TRAP..."
          className="flex-1 bg-transparent p-3 font-display text-lg uppercase outline-none"
          style={{ border: '2px solid var(--color-gray)', color: 'var(--color-offwhite)' }}
          onFocus={e => (e.target.style.borderColor = 'var(--color-acid)')}
          onBlur={e => (e.target.style.borderColor = 'var(--color-gray)')}
        />
        <button
          onClick={() => {
            if (filteredBeats.length === 0) return;
            const pick = filteredBeats[Math.floor(Math.random() * filteredBeats.length)];
            togglePlay(pick);
          }}
          className="px-5 font-display text-sm uppercase transition-colors shrink-0"
          style={{ border: '2px solid var(--color-acid)', color: 'var(--color-acid)' }}
        >
          SORTEAR
        </button>
      </div>

      {/* Category Chips */}
      <div className="flex gap-2 overflow-x-auto pb-3 mb-6">
        {BEAT_CATEGORIES.map(cat => {
          const active = activeCategory === cat;
          const count = cat === 'Todos' ? beats.length : beats.filter(b => b.category === cat).length;
          return (
            <button
              key={cat}
              onClick={() => setActiveCategory(cat)}
              className="px-3 py-2 font-display text-xs uppercase whitespace-nowrap transition-colors shrink-0"
              style={{
                border: `2px solid ${active ? 'var(--color-acid)' : 'var(--color-gray)'}`,
                backgroundColor: active ? 'var(--color-acid)' : 'transparent',
                color: active ? 'var(--color-background)' : 'var(--color-offwhite)',
              }}
            >
              {cat} ({count})
            </button>
          );
        })}
      </div>

      {/* List */}
      <div className="flex flex-col gap-3">
        {filteredBeats.map(beat => {
          const isPlaying = playingId === beat.id;
          return (
            <div
              key={beat.id}
              onClick={() => togglePlay(beat)}
              className="p-4 flex justify-between items-center gap-4 cursor-pointer transition-colors"
              style={{
                border: `2px solid ${isPlaying ? 'var(--color-acid)' : 'var(--color-offwhite)'}`,
                backgroundColor: isPlaying ? 'rgba(245,230,0,0.08)' : 'transparent',
              }}
            >
              <div className="flex items-center gap-4 min-w-0 flex-1">
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    togglePlay(beat);
                  }}
                  className="w-11 h-11 shrink-0 font-display text-lg flex items-center justify-center"
                  style={{
                    border: `2px solid ${isPlaying ? 'var(--color-acid)' : 'var(--color-gray)'}`,
                    backgroundColor: isPlaying ? 'var(--color-acid)' : 'transparent',
                    color: isPlaying ? 'var(--color-background)' : 'var(--color-offwhite)',
                  }}
                >
                  {isPlaying ? '⏸' : '▶'}
                </button>
                <div className="min-w-0 flex-1">
                  <div
                    className="font-display text-lg md:text-xl uppercase truncate"
                    style={{ color: isPlaying ? 'var(--color-acid)' : 'var(--color-offwhite)' }}
                    title={beat.name}
                  >
                    {beat.name}
                  </div>
                  <div className="flex items-center gap-2 text-xs uppercase tracking-wider mt-0.5" style={{ color: 'var(--color-gray)' }}>
                    <span>{beat.category || 'Beat'}</span>
                    <span>•</span>
                    <span>{beat.isFactory ? 'NATIVO' : 'IMPORTADO'}</span>
                  </div>
                </div>
              </div>

              {!beat.isFactory && (
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    handleDelete(beat);
                  }}
                  className="px-3 py-1 font-display text-lg shrink-0"
                  style={{ color: 'var(--color-red)', border: '1px solid var(--color-red)' }}
                  title="Excluir beat importado"
                >
                  X
                </button>
              )}
            </div>
          );
        })}

        {filteredBeats.length === 0 && (
          <div className="text-center p-8 font-display text-xl" style={{ border: '2px solid var(--color-gray)', color: 'var(--color-gray)' }}>
            NENHUM BEAT NESTA CATEGORIA / BUSCA
          </div>
        )}
      </div>
    </div>
  );
}
