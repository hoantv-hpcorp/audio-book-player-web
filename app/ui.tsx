"use client";

import { useRef, useState, Suspense, type FormEvent } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, AudioLines, BookOpen, Check, ChevronUp, Headphones, Pause, Play, RotateCcw, RotateCw, Search, Volume2, X } from "lucide-react";
import type { Book, Chapter } from "@/lib/catalog";
import { bookMatches, bookStatus, bookTimes, clock, durationLabel, speeds, type Filter, type Progress } from "@/lib/listening";
import { startingPoint, usePlayer } from "@/lib/player";

const filters: { value: Filter; label: string }[] = [
  { value: "all", label: "All books" }, { value: "in-progress", label: "In progress" }, { value: "finished", label: "Finished" },
];
function viewQuery(query: string, filter: Filter) {
  const params = new URLSearchParams();
  if (query) params.set("q", query);
  if (filter !== "all") params.set("status", filter);
  return params.size ? `?${params}` : "";
}

const bookHref = (book: Book, suffix: string) => `/books/${book.id}/${suffix}`;

function displayTitle(book: Book) {
  return book.title.replace(/ (?=\d+:)/u, "\u00a0");
}

function HeaderSearch({ initial, filter }: { initial: string; filter: Filter }) {
  const router = useRouter();
  const pathname = usePathname();
  const { saveCurrent } = usePlayer();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState(initial);
  const [submittedQuery, setSubmittedQuery] = useState(initial);
  if (submittedQuery !== initial) {
    setSubmittedQuery(initial);
    setQuery(initial);
  }

  function submitQuery(value: string) {
    saveCurrent();
    const href = `/${viewQuery(value.trim(), filter)}`;
    if (pathname === "/") router.replace(href, { scroll: false });
    else router.push(href);
  }

  function search(event: FormEvent) {
    event.preventDefault();
    submitQuery(query);
  }

  return <form className="search" role="search" onSubmit={search}>
    <button type="submit" aria-label="Search library"><Search size={19} aria-hidden="true" /></button>
    <input ref={inputRef} aria-label="Search by title or author" placeholder="Search by title or author" type="search" value={query} onChange={(event) => setQuery(event.target.value)} />
    {query && <button type="button" aria-label="Clear search field" onClick={() => {
      inputRef.current?.focus();
      setQuery("");
      if (initial) submitQuery("");
    }}><X size={18} aria-hidden="true" /></button>}
  </form>;
}

function SearchWithQuery() {
  const params = useSearchParams();
  const query = params.get("q") ?? "";
  const pathname = usePathname();
  return <HeaderSearch key={pathname} initial={query} filter={dataFilter(params.get("status"))} />;
}

export function Header() {
  const { saveCurrent } = usePlayer();
  const pathname = usePathname();
  const onPlayer = pathname.startsWith("/books/");
  return <header className={`site-header${onPlayer ? " site-header-player" : ""}`}>
    <div className="floating header-inner">
      <Link href="/" className="brand" onClick={saveCurrent} aria-label="Folio library"><span className="brand-icon"><AudioLines size={22} aria-hidden="true" /></span>folio.</Link>
      <nav aria-label="Main navigation"><Link href="/" aria-current={pathname === "/" ? "page" : onPlayer ? "location" : undefined} onClick={saveCurrent}>Library</Link></nav>
      <div className="header-search"><Suspense fallback={null}><SearchWithQuery /></Suspense></div>
    </div>
  </header>;
}

function Cover({ book, finished = false }: { book: Book; finished?: boolean }) {
  return <div className={`cover cover-${book.volume}`}>
    <div className="cover-copy" aria-hidden="true">
      <span className="cover-title" lang="vi">{displayTitle(book)}</span>
      <span className="cover-author">{book.author}</span>
    </div>
    {finished && <span className="finished" title="Finished"><Check size={19} aria-hidden="true" /><span className="sr-only">Finished</span></span>}
  </div>;
}

function Card({ book, suffix, progress, duration, onNavigate }: { book: Book; suffix: string; progress?: Progress; duration?: number; onNavigate: () => void }) {
  const status = bookStatus(progress);
  const times = progress && bookTimes(book, progress, duration);
  return <Link className="book-card" href={bookHref(book, suffix)} prefetch={false} onClick={onNavigate}>
    <Cover book={book} finished={status === "finished"} />
    <div className="card-copy">
      <h3 lang="vi">{displayTitle(book)}</h3>
      <p>{book.author} <span>·</span> {durationLabel(times?.total ?? book.duration)}</p>
      {status === "in-progress" && times && <progress aria-label="Book progress" value={times.percent} max={100} />}
    </div>
  </Link>;
}

function chapterName(chapter: Chapter) {
  return chapter.title.replace(/^Chương\s+\d+:\s*/iu, "");
}

function SkipButton({ forward = false, onClick, disabled }: { forward?: boolean; onClick: () => void; disabled?: boolean }) {
  const Icon = forward ? RotateCw : RotateCcw;
  return <button type="button" className={`skip${forward ? " skip-forward" : ""}`} aria-label={`${forward ? "Forward" : "Rewind"} 15 seconds`} onClick={onClick} disabled={disabled}>
    <Icon aria-hidden="true" /><span aria-hidden="true">15</span>
  </button>;
}

function PlayButton({ playing, onClick, label, className = "", disabled = false }: { playing: boolean; onClick: () => void; label?: string; className?: string; disabled?: boolean }) {
  return <button type="button" className={`play-button ${className}`} onClick={onClick} aria-label={label ?? (playing ? "Pause" : "Play")} disabled={disabled}>
    {playing ? <Pause aria-hidden="true" fill="currentColor" /> : <Play aria-hidden="true" fill="currentColor" />}
  </button>;
}

function Volume() {
  const { data, setVolume } = usePlayer();
  return <label className="volume">
    <Volume2 size={19} aria-hidden="true" />
    <input type="range" aria-label="Volume" min={0} max={1} step={0.01} value={data.volume} onChange={(event) => setVolume(event.target.valueAsNumber)} aria-valuetext={`${Math.round(data.volume * 100)} percent`} />
  </label>;
}

function ChapterPosition({ position, duration, onChange, disabled }: {
  position: number;
  duration: number;
  onChange: (position: number) => void;
  disabled: boolean;
}) {
  const value = Math.min(position, duration);
  return <input
    className="seek"
    type="range"
    aria-label="Chapter position"
    min={0}
    max={duration}
    step="any"
    value={value}
    onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
    aria-valuetext={`${clock(value)} of ${clock(duration)}`}
    disabled={disabled || duration <= 0}
  />;
}

function MiniPlayer({ book, suffix }: { book: Book; suffix: string }) {
  const { session, toggle, seek, saveCurrent } = usePlayer();
  if (!session) return null;
  const playing = session.state === "playing";
  const unavailable = session.state === "error";
  const href = bookHref(book, suffix);
  const openLabel = `Open player for ${book.title}`;
  return <aside className="mini floating" aria-label="Mini player">
    <ChapterPosition position={session.position} duration={session.duration} onChange={seek} disabled={unavailable} />
    <Link href={href} prefetch={false} className="mini-book" onClick={saveCurrent} aria-label={openLabel}>
      <Cover book={book} />
      <span className="mini-text">
        <strong lang="vi">{book.title}</strong>
        <span>Ch. {session.chapter.id} · <span lang="vi">{chapterName(session.chapter)}</span></span>
      </span>
    </Link>
    <div className="mini-transport">
      <SkipButton onClick={() => seek(session.position - 15)} disabled={unavailable} />
      <PlayButton playing={playing} onClick={toggle} label={session.state === "loading" ? "Cancel playback" : unavailable ? "Retry playback" : undefined} />
      <SkipButton forward onClick={() => seek(session.position + 15)} disabled={unavailable} />
    </div>
    <div className="mini-meta">
      <span className="mini-time">{clock(session.position)} / {clock(session.duration)}</span>
      <Volume />
      <Link href={href} prefetch={false} className="mini-open" onClick={saveCurrent} aria-label={openLabel}><ChevronUp size={22} aria-hidden="true" /></Link>
    </div>
    {(session.state === "loading" || session.error) && <span className="mini-status" role="status">
      {session.state === "loading" ? "Buffering…" : unavailable ? "Playback unavailable" : session.error}
    </span>}
  </aside>;
}

export function Library({ books }: { books: Book[] }) {
  const params = useSearchParams();
  return <LibraryView books={books} query={params.get("q") ?? ""} selectedFilter={dataFilter(params.get("status"))} />;
}

export function LibraryView({ books, query = "", selectedFilter = "all" }: { books: Book[]; query?: string; selectedFilter?: Filter }) {
  const { data, session, open, toggle, saveCurrent, ready } = usePlayer();
  const suffix = viewQuery(query, selectedFilter);
  const activeBook = books.find(({ id }) => id === session?.bookId);
  const visible = books.filter((book) => bookMatches(book, query, query ? "all" : selectedFilter, data.progress[book.id]));
  const resumeBook = books.filter(({ id }) => bookStatus(data.progress[id]) === "in-progress")
    .sort((a, b) => data.progress[b.id].lastListened - data.progress[a.id].lastListened)[0];
  const progress = resumeBook && data.progress[resumeBook.id];
  const resumeChapter = resumeBook?.chapters.find(({ id }) => id === progress?.chapterId);
  const resumeIsActive = session?.bookId === resumeBook?.id && session?.chapter.id === resumeChapter?.id;
  const resumeTimes = resumeBook && progress && bookTimes(resumeBook,
    resumeIsActive && session ? { ...progress, position: session.position } : progress,
    resumeIsActive ? session?.duration : undefined);

  function changeFilter(value: Filter) {
    window.history.replaceState(null, "", "/" + viewQuery("", value));
  }

  const clearSearch = `/${viewQuery("", selectedFilter)}`;
  const bookCount = `${visible.length} ${visible.length === 1 ? "book" : "books"}`;

  return <>
    <main id="main" tabIndex={-1} className={`shell library ${activeBook ? "has-mini" : ""}`}>
      <div className={`library-heading${query ? " search-heading" : ""}`}>
        <h1>{query ? "Search results" : "Your library"}</h1>
        {query ? <>
          <p className="search-count" role="status">{bookCount} {visible.length === 1 ? "matches" : "match"} “{query}”</p>
          <Link href={clearSearch} scroll={false} className="clear">Clear search</Link>
        </> : <p className="library-count">{books.length} {books.length === 1 ? "audiobook" : "audiobooks"}</p>}
        <div className="mobile-search"><HeaderSearch initial={query} filter={selectedFilter} /></div>
      </div>
      {!query && resumeBook && resumeChapter && resumeTimes && <section className="continue" aria-labelledby="continue-heading">
        <div className="continue-art" aria-hidden="true" />
        <div className="continue-copy">
          <h2 id="continue-heading" className="kicker">Continue listening</h2>
          <p className="continue-title" lang="vi">{displayTitle(resumeBook)}</p>
          <p className="continue-byline">{resumeBook.author} · Narrated by <span lang="vi">{resumeBook.narrators.join(", ")}</span></p>
          <p className="continue-chapter">Chapter {resumeChapter.id} · <span lang="vi">{chapterName(resumeChapter)}</span></p>
          <div className="continue-progress">
            <progress aria-label="Book progress" value={resumeTimes.percent} max={100} />
            <span>{durationLabel(resumeTimes.remaining)} left</span>
          </div>
          <div className="actions">
            <button className="button primary" onClick={() => {
              if (!resumeIsActive || session?.state === "error") open(resumeBook);
              else if (session?.state === "paused") toggle();
            }}><Play size={16} fill="currentColor" aria-hidden="true" /> Resume</button>
            <Link className="continue-details" href={bookHref(resumeBook, suffix)} prefetch={false} onClick={saveCurrent}>
              <span className="desktop-details">Book details</span><span className="mobile-details">Details</span><ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>}
      <section aria-labelledby={query ? undefined : "shelf-heading"} className="shelf">
        {!query && <div className="shelf-header">
          <h2 id="shelf-heading">All audiobooks</h2>
          <span className="result-count" role="status">{bookCount}</span>
          <div className="filters" role="group" aria-label="Listening status">
            {filters.map(({ value, label }) => <button type="button" key={value} aria-pressed={value === selectedFilter} onClick={() => changeFilter(value)}>{label}</button>)}
          </div>
        </div>}
        {visible.length > 0 ? <div className="book-grid">
          {visible.map((book) => {
            const saved = data.progress[book.id];
            const active = session?.bookId === book.id && session.chapter.id === saved?.chapterId ? session : undefined;
            return <Card key={book.id} book={book} suffix={suffix} progress={saved && active ? { ...saved, position: active.position } : saved} duration={active?.duration} onNavigate={saveCurrent} />;
          })}
        </div> : <div className="empty">
          <BookOpen aria-hidden="true" />
          <h3>{!books.length ? "Your library is empty" : !ready && !query && selectedFilter !== "all" ? "Loading listening progress…" : "No matching books"}</h3>
          {ready && books.length > 0 && !query && selectedFilter !== "all" && <button className="button secondary" onClick={() => changeFilter("all")}>Show all books</button>}
        </div>}
      </section>
    </main>
    {activeBook && <MiniPlayer book={activeBook} suffix={suffix} />}
  </>;
}

function dataFilter(value: string | null): Filter {
  return value === "finished" || value === "in-progress" ? value : "all";
}

export function BookPlayer({ book }: { book: Book }) {
  const { data, session, ready, open, toggle, selectChapter, seek, setSpeed, saveCurrent } = usePlayer();
  const [prepared, setPrepared] = useState<{ chapter: Chapter; position: number }>();
  const active = session?.bookId === book.id ? session : undefined;
  const saved = startingPoint(book, data.progress[book.id]);
  const chapter = active?.chapter ?? prepared?.chapter ?? saved.chapter;
  const duration = active?.duration ?? chapter.duration;
  const position = Math.min(duration, active?.position ?? prepared?.position ?? saved.position);
  const total = book.duration - chapter.duration + duration;

  function moveTo(value: number) {
    const bounded = Math.min(duration, Math.max(0, value));
    if (active) seek(bounded);
    else setPrepared({ chapter, position: bounded });
  }

  const playing = active?.state === "playing";
  const seekDisabled = !ready || active?.state === "error";

  return <main id="main" tabIndex={-1} className="shell player-page">
    <div className="player-nav">
      <Suspense fallback={<BackLink href="/" onNavigate={saveCurrent} />}><LibraryBack onNavigate={saveCurrent} /></Suspense>
      <span className="now-playing kicker">Now playing</span>
      {playing && <AudioLines className="playing-mark" size={21} aria-label="Playing" />}
    </div>
    <div className="player-layout">
      <div className="player-cover"><Cover book={book} /></div>
      <header className="player-title">
        <p className="genre kicker">{book.genre}</p>
        <h1 id="book-title" lang="vi">{displayTitle(book)}</h1>
        <p className="book-byline"><span className="by-prefix">By </span>{book.author} · {durationLabel(total)}</p>
      </header>
      <div className="player-controls">
        <section className="transport" aria-labelledby="current-chapter">
          <div className="kicker">Chapter {chapter.id} of {book.chapters.length}</div>
          <h2 id="current-chapter" lang="vi">{chapterName(chapter)}</h2>
          <ChapterPosition position={position} duration={duration} onChange={moveTo} disabled={seekDisabled} />
          <div className="times"><span>{clock(position)}</span><span>{clock(duration)}</span></div>
          <div className="control-row">
            <div className="transport-actions">
              <SkipButton onClick={() => moveTo(position - 15)} disabled={seekDisabled} />
              <PlayButton playing={playing} label={active?.state === "loading" ? "Cancel playback" : active?.state === "error" ? "Retry playback" : undefined} disabled={!ready} onClick={() => {
                if (active) toggle();
                else open(book, chapter, position);
              }} />
              <SkipButton forward onClick={() => moveTo(position + 15)} disabled={seekDisabled} />
            </div>
            <select className="speed" aria-label="Playback speed" value={data.speed} onChange={(event) => setSpeed(Number(event.target.value))}>
              {speeds.map((speed) => <option key={speed} value={speed}>{speed}×</option>)}
            </select>
            <Volume />
          </div>
          {(active?.state === "loading" || active?.error) && <p className="play-status" role="status">
            {active.error ?? "Buffering…"}
            {active.state === "error" && <button className="retry" onClick={toggle}>Retry</button>}
          </p>}
        </section>
        <section className="chapters" aria-labelledby="chapters-heading">
          <div className="chapters-header">
            <h2 id="chapters-heading">Chapters</h2>
            <span>{book.chapters.length} {book.chapters.length === 1 ? "chapter" : "chapters"}</span>
          </div>
          <ol>
            {book.chapters.map((item) => <li key={item.id}>
              <button type="button" aria-current={item.id === chapter.id ? "true" : undefined} disabled={!ready} onClick={() => {
                if (active) selectChapter(book, item);
                else setPrepared({ chapter: item, position: 0 });
              }}>
                <span className="chapter-number" aria-hidden="true">{item.id === chapter.id ? <AudioLines size={17} /> : String(item.id).padStart(2, "0")}</span>
                <span className="chapter-name" lang="vi">{chapterName(item)}</span>
                <span className="chapter-duration">{clock(item.id === chapter.id ? duration : item.duration)}</span>
              </button>
            </li>)}
          </ol>
        </section>
      </div>
      <section className="about" aria-labelledby="about-heading">
        <h2 id="about-heading" className="kicker">About the book</h2>
        <p>{book.synopsis}</p>
        <p className="narrator"><Headphones size={19} aria-hidden="true" /> <span>Narrated by <span lang="vi">{book.narrators.join(", ")}</span></span></p>
      </section>
    </div>
  </main>;
}

function LibraryBack({ onNavigate }: { onNavigate: () => void }) {
  const params = useSearchParams();
  return <BackLink href={`/${viewQuery(params.get("q") ?? "", dataFilter(params.get("status")))}`} onNavigate={onNavigate} />;
}

function BackLink({ href, onNavigate }: { href: string; onNavigate: () => void }) {
  return <Link className="back-link" href={href} onClick={onNavigate}><ArrowLeft size={19} aria-hidden="true" /><span className="desktop-back">Back to library</span><span className="mobile-back">Library</span></Link>;
}
