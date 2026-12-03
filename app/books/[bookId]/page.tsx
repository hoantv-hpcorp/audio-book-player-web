import { notFound } from "next/navigation";
import { books } from "@/lib/catalog";
import { BookPlayer } from "../../ui";

export const dynamicParams = false;

export function generateStaticParams() {
  return books.map(({ id }) => ({ bookId: id }));
}

type Props = { params: Promise<{ bookId: string }> };

export async function generateMetadata({ params }: Props) {
  const { bookId } = await params;
  return { title: books.find(({ id }) => id === bookId)?.title ?? "Book unavailable" };
}

export default async function BookPage({ params }: Props) {
  const { bookId } = await params;
  const book = books.find(({ id }) => id === bookId);
  if (!book) notFound();
  return <BookPlayer book={book} />;
}
