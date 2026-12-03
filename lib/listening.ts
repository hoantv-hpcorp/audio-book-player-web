import type { Book } from "./catalog";

export type Progress = {
  chapterId: number;
  position: number;
  finished: boolean;
  replaying: boolean;
  lastListened: number;
};
export type Filter = "all" | "in-progress" | "finished";
export const speeds = [0.75, 1, 1.25, 1.5, 1.75, 2];

export function bookStatus(progress?: Progress): "not-started" | "in-progress" | "finished" {
  if (progress?.finished) return "finished";
  return progress ? "in-progress" : "not-started";
}

export function bookMatches(book: Book, query: string, filter: Filter, progress?: Progress) {
  const term = query.trim().normalize("NFC").toLocaleLowerCase();
  return (filter === "all" || filter === bookStatus(progress))
    && [book.title, book.author].some((value) => value.normalize("NFC").toLocaleLowerCase().includes(term));
}

export function bookTimes(book: Book, progress: Progress, activeDuration?: number) {
  const index = book.chapters.findIndex((chapter) => chapter.id === progress.chapterId);
  const chapter = book.chapters[index];
  const duration = activeDuration ?? chapter?.duration ?? 0;
  const total = book.duration - (chapter?.duration ?? 0) + duration;
  const elapsed = book.chapters.slice(0, Math.max(0, index)).reduce((sum, item) => sum + item.duration, 0)
    + Math.min(duration, progress.position);
  return { total, remaining: Math.max(0, total - elapsed), percent: total ? elapsed / total * 100 : 0 };
}

export function clock(seconds: number) {
  const value = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(value / 3600);
  const minutes = Math.floor(value / 60) % 60;
  const remainder = String(value % 60).padStart(2, "0");
  return hours ? `${hours}:${String(minutes).padStart(2, "0")}:${remainder}` : `${minutes}:${remainder}`;
}

export function durationLabel(seconds: number) {
  const minutes = Math.round(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} hr ${minutes % 60} min` : `${minutes} min`;
}
