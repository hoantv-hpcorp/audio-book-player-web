import { Suspense } from "react";
import { books } from "@/lib/catalog";
import { Library, LibraryView } from "./ui";

export default function LibraryPage() {
  return <Suspense fallback={<LibraryView books={books} />}><Library books={books} /></Suspense>;
}
