'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward, Volume2 } from 'lucide-react';
import { ru } from '../config/locale';

const tracks = [
  { name: "01 - It's the Sims", file: "01 - It's the Sims.mp3" },
  { name: '03 - Test Card 44', file: '03 - Test Card 44.mp3' },
  { name: '04 - Breakfast', file: '04 - Breakfast.mp3' },
  { name: '06 - Milan', file: '06 - Milan.mp3' },
  { name: '07 - Take This', file: '07 - Take This.mp3' },
  { name: '08 - Josine', file: '08 - Josine.mp3' },
  { name: '09 - August', file: '09 - August.mp3' },
  { name: '10 - Test Card 68', file: '10 - Test Card 68.mp3' },
  { name: '11 - Topography', file: '11 - Topography.mp3' },
  { name: '12 - Here Come the Autumn', file: '12 - Here Come the Autumn.mp3' },
  { name: '13 - Beatrix', file: '13 - Beatrix.mp3' },
  { name: '14 - Me Too', file: '14 - Me Too.mp3' },
  { name: '16 - December', file: '16 - December.mp3' },
  { name: '17 - Goodbye MBK', file: '17 - Goodbye MBK.mp3' },
  { name: '18 - Hello Tomorrow', file: '18 - Hello Tomorrow.mp3' },
] as const;

type PlayerMode = 'lobby' | 'game';
type SavedPlayer = { trackIndex: number; volume: number; isPlaying: boolean; mode: PlayerMode };
const storageKey = 'olya-game-music';

function readSavedPlayer(): SavedPlayer | null {
  try {
    const value = window.localStorage.getItem(storageKey);
    if (!value) return null;
    const parsed = JSON.parse(value) as Partial<SavedPlayer>;
    if (
      typeof parsed.trackIndex !== 'number' ||
      typeof parsed.volume !== 'number' ||
      typeof parsed.isPlaying !== 'boolean' ||
      (parsed.mode !== 'lobby' && parsed.mode !== 'game')
    ) {
      return null;
    }
    return {
      trackIndex: Math.max(0, Math.min(tracks.length - 1, parsed.trackIndex)),
      volume: Math.max(0, Math.min(1, parsed.volume)),
      isPlaying: parsed.isPlaying,
      mode: parsed.mode,
    };
  } catch {
    return null;
  }
}

export type GameMusicControls = { start: () => void; fadeOut: () => Promise<void> };

export function GameMusicPlayer({
  mode,
  dialogueActive = false,
  autoPlay = true,
  className = '',
  onRegisterControls,
}: {
  mode: PlayerMode;
  dialogueActive?: boolean;
  autoPlay?: boolean;
  className?: string;
  onRegisterControls?: (controls: GameMusicControls) => void;
}) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const loadedTrackIndex = useRef<number | null>(null);
  const lastModeRef = useRef(mode);
  const [trackIndex, setTrackIndex] = useState(mode === 'lobby' ? 0 : 1);
  const [volume, setVolume] = useState(0.45);
  const [isPlaying, setPlaying] = useState(false);
  const [isReady, setReady] = useState(false);

  useEffect(() => {
    const stored = readSavedPlayer();
    if (stored) {
      setVolume(stored.volume);
      setPlaying(stored.isPlaying);
      setTrackIndex(
        mode === 'lobby' ? 0 : stored.mode === 'lobby' ? 1 : Math.max(1, stored.trackIndex),
      );
    } else {
      setPlaying(autoPlay);
    }
    setReady(true);
  }, [autoPlay, mode]);

  useEffect(() => {
    if (!isReady) return;
    if (lastModeRef.current === 'lobby' && mode === 'game') {
      setTrackIndex(1);
    } else if (mode === 'lobby') {
      setTrackIndex(0);
    }
    lastModeRef.current = mode;
  }, [isReady, mode]);

  useEffect(() => {
    if (!isReady) return;
    const state: SavedPlayer = {
      trackIndex: mode === 'lobby' ? 0 : trackIndex,
      volume,
      isPlaying,
      mode,
    };
    window.localStorage.setItem(storageKey, JSON.stringify(state));
  }, [isPlaying, isReady, mode, trackIndex, volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !isReady || loadedTrackIndex.current === trackIndex) return;
    loadedTrackIndex.current = trackIndex;
    audio.src = `/audio/music/${encodeURIComponent(tracks[trackIndex].file)}`;
    audio.load();
    if (isPlaying) {
      void audio.play().catch((error: unknown) => {
        if (!(error instanceof DOMException) || error.name !== 'AbortError') setPlaying(false);
      });
    }
  }, [isReady, isPlaying, trackIndex]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const target = Math.max(0, Math.min(1, dialogueActive ? volume * 0.2 : volume));
    const from = Math.max(0, Math.min(1, audio.volume));
    const startedAt = performance.now();
    const duration = 450;
    let frame = 0;
    const fade = (now: number) => {
      const progress = Math.min((now - startedAt) / duration, 1);
      if (audioRef.current) {
        audioRef.current.volume = Math.max(0, Math.min(1, from + (target - from) * progress));
      }
      if (progress < 1) frame = requestAnimationFrame(fade);
    };
    frame = requestAnimationFrame(fade);
    return () => cancelAnimationFrame(frame);
  }, [dialogueActive, volume]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      void audio.play().catch((error: unknown) => {
        if (!(error instanceof DOMException) || error.name !== 'AbortError') setPlaying(false);
      });
    } else {
      audio.pause();
    }
  }, [isPlaying]);

  const startPlayback = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setPlaying(true);
    try {
      window.localStorage.setItem(
        storageKey,
        JSON.stringify({
          trackIndex: mode === 'lobby' ? 0 : trackIndex,
          volume,
          isPlaying: true,
          mode,
        }),
      );
      if (audio.paused)
        void audio.play().catch((error: unknown) => {
          if (!(error instanceof DOMException) || error.name !== 'AbortError') setPlaying(false);
        });
    } catch {
      if (audio.paused)
        void audio.play().catch((error: unknown) => {
          if (!(error instanceof DOMException) || error.name !== 'AbortError') setPlaying(false);
        });
    }
  }, [mode, trackIndex, volume]);

  const fadeOut = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return Promise.resolve();
    const from = audio.volume;
    const startedAt = performance.now();
    const duration = 420;
    return new Promise<void>((resolve) => {
      let frame = 0;
      const fade = (now: number) => {
        const progress = Math.min((now - startedAt) / duration, 1);
        audio.volume = from * (1 - progress);
        if (progress < 1) frame = requestAnimationFrame(fade);
        else {
          audio.pause();
          audio.volume = from;
          cancelAnimationFrame(frame);
          resolve();
        }
      };
      frame = requestAnimationFrame(fade);
    });
  }, []);

  useEffect(() => {
    onRegisterControls?.({ start: startPlayback, fadeOut });
  }, [fadeOut, onRegisterControls, startPlayback]);

  const changeTrack = useCallback((next: number) => {
    const bounded = Math.max(1, Math.min(tracks.length - 1, next));
    setTrackIndex(bounded);
  }, []);

  const togglePlayback = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setPlaying(false);
      return;
    }
    setPlaying(true);
    void audio.play().catch((error: unknown) => {
      if (!(error instanceof DOMException) || error.name !== 'AbortError') setPlaying(false);
    });
  };

  return (
    <div
      className={`game-music-player${mode === 'lobby' ? ' game-music-player-lobby' : ''}${className ? ` ${className}` : ''}`}
      data-testid="game-music-player"
    >
      <audio
        aria-label={tracks[trackIndex].name}
        loop={mode === 'lobby'}
        preload="none"
        ref={audioRef}
        onEnded={() => {
          if (mode === 'game' && trackIndex < tracks.length - 1) changeTrack(trackIndex + 1);
          else if (mode === 'game') setPlaying(false);
        }}
      />
      <button
        aria-label={ru.gameMusic.previous}
        disabled={mode === 'lobby' || trackIndex <= 1}
        onClick={() => changeTrack(trackIndex - 1)}
        type="button"
      >
        <SkipBack size={15} />
      </button>
      <button
        aria-label={isPlaying ? ru.gameMusic.pause : ru.gameMusic.play}
        onClick={togglePlayback}
        type="button"
      >
        {isPlaying ? <Pause size={16} /> : <Play size={16} />}
      </button>
      <button
        aria-label={ru.gameMusic.next}
        disabled={mode === 'lobby' || trackIndex >= tracks.length - 1}
        onClick={() => changeTrack(trackIndex + 1)}
        type="button"
      >
        <SkipForward size={15} />
      </button>
      <span className="game-music-player-track" title={tracks[trackIndex].name}>
        {tracks[trackIndex].name}
      </span>
      <label className="game-music-player-volume" title={ru.gameMusic.volume}>
        <Volume2 size={15} />
        <input
          aria-label={ru.gameMusic.volume}
          max="1"
          min="0"
          onChange={(event) => setVolume(Number(event.currentTarget.value))}
          step="0.01"
          type="range"
          value={volume}
        />
      </label>
    </div>
  );
}
