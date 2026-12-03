import Link from "next/link";

export default function NotFound() {
  return <main id="main" tabIndex={-1} className="shell library">
    <h1>Book unavailable</h1>
    <p className="muted">This page isn’t in your library.</p>
    <Link className="button primary" href="/">Back to library</Link>
  </main>;
}
