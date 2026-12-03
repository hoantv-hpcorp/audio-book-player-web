"use client";

import { createContext, useContext, useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import type { Book, Chapter } from "./catalog";
import { speeds, type Progress } from "./listening";

type Snapshot = {
  activeId?: string;
  progress: Record<string, Progress>;
  speed: number;
  volume: number;
};

type Session = {
  bookId: string;
  chapter: Chapter;
  position: number;
  duration: number;
  state: "paused" | "loading" | "playing" | "error";
  error?: string;
};

const storageKey = "folio:listening:v1";
const initial: Snapshot = { progress: {}, speed: 1, volume: 1 };

function restore(books: Book[]): Snapshot {
  try {
    const value = JSON.parse(localStorage.getItem(storageKey) ?? "null");
    if (!value || typeof value !== "object") return initial;
    const progress: Snapshot["progress"] = {};
    for (const book of books) {
      const item = value.progress?.[book.id];
      const chapter = book.chapters.find(({ id }) => id === item?.chapterId);
      if (!chapter || !Number.isFinite(item.position) || item.position < 0 || !Number.isFinite(item.lastListened)) continue;
      progress[book.id] = {
        chapterId: chapter.id, position: item.position, lastListened: item.lastListened,
        finished: item.finished === true, replaying: item.finished === true && item.replaying === true,
      };
    }
    return {
      progress,
      activeId: progress[value.activeId] ? value.activeId : undefined,
      speed: speeds.includes(value.speed) ? value.speed : 1,
      volume: Number.isFinite(value.volume) ? Math.min(1, Math.max(0, value.volume)) : 1,
    };
  } catch {
    return initial;
  }
}

export function startingPoint(book: Book, progress?: Progress) {
  const saved = progress && (!progress.finished || progress.replaying) ? progress : undefined;
  return {
    chapter: book.chapters.find(({ id }) => id === saved?.chapterId) ?? book.chapters[0],
    position: saved?.position ?? 0,
  };
}

function usePlayback(books: Book[]) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const snapshot = useRef(initial);
  const current = useRef<Session | undefined>(undefined);
  const confirmedPosition = useRef(0);
  const loaded = useRef(false);
  const seeking = useRef(false);
  const atManualEnd = useRef(false);
  const requestedPlay = useRef(false);
  const playedChapter = useRef(false);
  const generation = useRef(0);
  const lastSave = useRef(0);
  const [data, setData] = useState(initial);
  const [session, setSession] = useState<Session>();
  const [ready, setReady] = useState(false);

  function update(next: Session) {
    current.current = next;
    setSession(next);
  }

  function persist() {
    try {
      localStorage.setItem(storageKey, JSON.stringify(snapshot.current));
    } catch {
      // Keep the current tab usable when storage is blocked or full.
    }
  }

  function changeData(next: Snapshot) {
    snapshot.current = next;
    setData(next);
    persist();
  }

  function record(active: Session, finished = false) {
    const data = snapshot.current;
    const previous = data.progress[active.bookId];
    changeData({
      ...data,
      activeId: active.bookId,
      progress: {
        ...data.progress,
        [active.bookId]: {
          chapterId: active.chapter.id,
          position: active.position,
          lastListened: Date.now(),
          finished: finished || previous?.finished === true,
          replaying: !finished && previous?.finished === true,
        },
      },
    });
    lastSave.current = Date.now();
  }

  function matchingSource(audio: HTMLAudioElement, active: Session) {
    return (audio.currentSrc || audio.src) === active.chapter.audioUrl;
  }

  function fail(token: number, error?: unknown) {
    if (token !== generation.current || !current.current || !requestedPlay.current && error instanceof DOMException && error.name === "AbortError") return;
    requestedPlay.current = false;
    const blocked = error instanceof DOMException && error.name === "NotAllowedError";
    audioRef.current?.pause();
    update({
      ...current.current,
      position: confirmedPosition.current,
      state: blocked ? "paused" : "error",
      error: blocked ? "Press Play to start listening." : "This chapter couldn’t play. Check your connection and try again.",
    });
  }

  function play() {
    const audio = audioRef.current;
    if (!audio || !current.current) return;
    requestedPlay.current = true;
    const token = ++generation.current;
    update({ ...current.current, state: "loading", error: undefined });
    void audio.play().catch((error: unknown) => fail(token, error));
  }

  function load(book: Book, chapter: Chapter, position: number, shouldPlay: boolean) {
    const audio = audioRef.current;
    if (!audio) return;
    ++generation.current;
    requestedPlay.current = false;
    audio.pause();
    loaded.current = false;
    seeking.current = false;
    atManualEnd.current = false;
    playedChapter.current = false;
    confirmedPosition.current = position;
    update({ bookId: book.id, chapter, position, duration: chapter.duration, state: "paused" });
    audio.src = chapter.audioUrl;
    if (shouldPlay) {
      play();
    } else {
      audio.load();
    }
  }

  function saveCurrent() {
    const active = current.current;
    if (!active || !playedChapter.current) return;
    const position = confirmedPosition.current;
    const previous = snapshot.current.progress[active.bookId];
    if (previous?.chapterId !== active.chapter.id || previous.position !== position) record({ ...active, position });
  }

  function open(book: Book, chapter?: Chapter, position?: number) {
    const saved = startingPoint(book, snapshot.current.progress[book.id]);
    saveCurrent();
    load(book, chapter ?? saved.chapter, position ?? saved.position, true);
  }

  function toggle() {
    const active = current.current;
    const audio = audioRef.current;
    if (!active || !audio) return;
    const book = books.find(({ id }) => id === active.bookId);
    if (!book) return;
    if (requestedPlay.current) {
      ++generation.current;
      requestedPlay.current = false;
      audio.pause();
      saveCurrent();
      update({ ...active, state: "paused" });
    } else if (active.state === "error") {
      load(book, active.chapter, active.position, true);
    } else if (audio.ended || active.position >= active.duration) {
      const saved = snapshot.current.progress[book.id];
      const completed = saved?.finished && !saved.replaying;
      load(book, completed ? book.chapters[0] : active.chapter, 0, true);
    } else if (!audio.getAttribute("src")) {
      load(book, active.chapter, active.position, true);
    } else {
      play();
    }
  }

  function selectChapter(book: Book, chapter: Chapter) {
    const active = current.current;
    if (!active || active.bookId !== book.id) return;
    const playing = requestedPlay.current;
    saveCurrent();
    load(book, chapter, 0, playing);
    if (snapshot.current.progress[book.id] && !snapshot.current.progress[book.id].finished) {
      record(current.current!);
    }
  }

  function seek(value: number) {
    const active = current.current;
    const audio = audioRef.current;
    if (!active || !audio || active.state === "error") return;
    const position = Math.max(0, Math.min(value, active.duration));
    const next = { ...active, position };
    atManualEnd.current = position === active.duration;
    if (loaded.current && position !== audio.currentTime) {
      seeking.current = true;
      audio.currentTime = position;
    } else if (!audio.getAttribute("src") && snapshot.current.progress[active.bookId]?.chapterId === active.chapter.id) {
      confirmedPosition.current = position;
      record(next);
    }
    update(next);
  }

  function setSpeed(speed: number) {
    if (audioRef.current) {
      audioRef.current.defaultPlaybackRate = speed;
      audioRef.current.playbackRate = speed;
    }
    changeData({ ...snapshot.current, speed });
  }

  function setVolume(volume: number) {
    if (audioRef.current) audioRef.current.volume = volume;
    changeData({ ...snapshot.current, volume });
  }

  const flushProgress = useEffectEvent(saveCurrent);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    let cancelled = false;
    const flush = () => flushProgress();
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    queueMicrotask(() => {
      if (cancelled) return;
      const saved = restore(books);
      snapshot.current = saved;
      setData(saved);
      audio.defaultPlaybackRate = saved.speed;
      audio.playbackRate = saved.speed;
      audio.volume = saved.volume;
      const book = books.find(({ id }) => id === saved.activeId);
      if (book) {
        const { chapter, position } = startingPoint(book, saved.progress[book.id]);
        confirmedPosition.current = position;
        update({ bookId: book.id, chapter, position, duration: chapter.duration, state: "paused" });
      }
      setReady(true);
    });
    window.addEventListener("pagehide", flush);
    window.addEventListener("popstate", flush);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      cancelled = true;
      window.removeEventListener("pagehide", flush);
      window.removeEventListener("popstate", flush);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [books]);

  const audio = <audio
    ref={audioRef}
    preload="none"
    onLoadedMetadata={(event) => {
      const active = current.current;
      const audio = event.currentTarget;
      if (!active || !matchingSource(audio, active) || !Number.isFinite(audio.duration)) return;
      loaded.current = true;
      const position = Math.min(active.position, audio.duration);
      if (position !== audio.currentTime) {
        seeking.current = true;
        audio.currentTime = position;
      }
      update({ ...active, duration: audio.duration, position });
    }}
    onPlaying={(event) => {
      const active = current.current;
      if (!active || !requestedPlay.current || !matchingSource(event.currentTarget, active)) return;
      playedChapter.current = true;
      update({ ...active, state: "playing", error: undefined });
      if (!seeking.current) record(active);
    }}
    onWaiting={(event) => {
      const active = current.current;
      if (active && requestedPlay.current && matchingSource(event.currentTarget, active)) update({ ...active, state: "loading" });
    }}
    onPause={(event) => {
      const active = current.current;
      const audio = event.currentTarget;
      if (!active || !requestedPlay.current || !audio.paused || audio.ended || !matchingSource(audio, active)) return;
      requestedPlay.current = false;
      saveCurrent();
      update({ ...active, state: "paused" });
    }}
    onTimeUpdate={(event) => {
      const active = current.current;
      const audio = event.currentTarget;
      if (!active || !loaded.current || seeking.current || !matchingSource(audio, active) || active.state === "error") return;
      confirmedPosition.current = audio.currentTime;
      const next = { ...active, position: audio.currentTime };
      update(next);
      if (playedChapter.current && Date.now() - lastSave.current >= 3000) record(next);
    }}
    onSeeked={(event) => {
      const active = current.current;
      const audio = event.currentTarget;
      if (!active || !loaded.current || !matchingSource(audio, active) || active.state === "error") return;
      seeking.current = false;
      confirmedPosition.current = audio.currentTime;
      const next = { ...active, position: audio.currentTime };
      update(next);
      if (playedChapter.current || snapshot.current.progress[active.bookId]?.chapterId === active.chapter.id) record(next);
    }}
    onEnded={(event) => {
      const active = current.current;
      const audio = event.currentTarget;
      if (!active || !audio.ended || !matchingSource(audio, active) || !playedChapter.current) return;
      if (atManualEnd.current) {
        requestedPlay.current = false;
        saveCurrent();
        update({ ...active, position: active.duration, state: "paused" });
        return;
      }
      const book = books.find(({ id }) => id === active.bookId)!;
      const index = book.chapters.findIndex(({ id }) => id === active.chapter.id);
      const next = book.chapters[index + 1];
      if (next) {
        load(book, next, 0, true);
        record(current.current!);
      } else {
        requestedPlay.current = false;
        const ended = { ...active, position: active.duration, state: "paused" } as const;
        update(ended);
        record(ended, true);
        playedChapter.current = false;
      }
    }}
    onError={(event) => {
      if (current.current && event.currentTarget.error && matchingSource(event.currentTarget, current.current)) {
        saveCurrent();
        fail(generation.current);
      }
    }}
  />;

  return { data, session, ready, audio, open, toggle, selectChapter, seek, setSpeed, setVolume, saveCurrent };
}

const PlaybackContext = createContext<ReturnType<typeof usePlayback> | null>(null);

export function PlaybackProvider({ books, children }: { books: Book[]; children: ReactNode }) {
  const player = usePlayback(books);
  return <PlaybackContext.Provider value={player}>{children}{player.audio}</PlaybackContext.Provider>;
}

export function usePlayer() {
  const player = useContext(PlaybackContext);
  if (!player) throw new Error("PlaybackProvider is required");
  return player;
}
