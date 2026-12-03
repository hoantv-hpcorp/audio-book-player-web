import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { bookMatches, bookStatus, bookTimes, clock, durationLabel } from "../lib/listening.ts";

const book = {
  id: "harry-potter-tap-1",
  title: "Harry Potter tập 1: Hòn đá phù thủy",
  author: "J.K.Rowling",
  duration: 300,
  chapters: [{ id: 1, duration: 100 }, { id: 2, duration: 200 }],
};

const progress = { chapterId: 2, position: 50, lastListened: 1000, finished: false, replaying: false };

test("title and author search combine with the selected status", () => {
  assert.equal(bookMatches(book, " HÒN ĐÁ ", "all"), true);
  assert.equal(bookMatches(book, "ROWLING", "in-progress", progress), true);
  assert.equal(bookMatches(book, "ROWLING", "finished", progress), false);
  assert.equal(bookMatches(book, "other", "all", progress), false);
});

test("a replay keeps the completion mark", () => {
  assert.equal(bookStatus(), "not-started");
  assert.equal(bookStatus(progress), "in-progress");
  assert.equal(bookStatus({ ...progress, finished: true, replaying: true }), "finished");
});

test("remaining time and progress account for the active audio metadata", () => {
  assert.deepEqual(bookTimes(book, progress), { total: 300, remaining: 150, percent: 50 });
  assert.deepEqual(bookTimes(book, progress, 150), { total: 250, remaining: 100, percent: 60 });
  assert.equal(clock(3661.5), "1:01:01");
  assert.equal(durationLabel(3661.5), "1 hr 1 min");
});

test("all seven supplied volumes contain unique playable chapter references", () => {
  let count = 0;
  for (let volume = 1; volume <= 7; volume++) {
    const raw = JSON.parse(readFileSync(new URL(`../data/harry-potter-tap-${volume}.json`, import.meta.url), "utf8"));
    assert.ok(raw.title && raw.author && raw.narrators.length);
    assert.ok(raw.chapters.length);
    assert.equal(new Set(raw.chapters.map(({ index }) => index)).size, raw.chapters.length);
    for (const chapter of raw.chapters) {
      assert.ok(chapter.title);
      assert.ok(Number.isFinite(chapter.audio_length_seconds) && chapter.audio_length_seconds > 0);
      assert.equal(new URL(chapter.audio_source).protocol, "https:");
    }
    count += raw.chapters.length;
  }
  assert.equal(count, 199);
});
