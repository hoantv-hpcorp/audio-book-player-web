import volume1 from "../data/harry-potter-tap-1.json";
import volume2 from "../data/harry-potter-tap-2.json";
import volume3 from "../data/harry-potter-tap-3.json";
import volume4 from "../data/harry-potter-tap-4.json";
import volume5 from "../data/harry-potter-tap-5.json";
import volume6 from "../data/harry-potter-tap-6.json";
import volume7 from "../data/harry-potter-tap-7.json";

export type Chapter = { id: number; title: string; duration: number; audioUrl: string };
export type Book = {
  id: string;
  volume: number;
  title: string;
  author: string;
  narrators: string[];
  genre: string;
  synopsis: string;
  duration: number;
  chapters: Chapter[];
};

const synopses = [
  "At eleven, Harry discovers a world of magic and a place at Hogwarts. His first year brings close friendships and a mystery hidden inside the school.",
  "Harry returns to Hogwarts as a series of attacks brings an old school legend back to life. He and his friends look for the truth behind the Chamber of Secrets.",
  "An escaped prisoner casts a shadow over Harry’s third year. As Hogwarts tightens its defenses, Harry learns more about the people who knew his parents.",
  "Hogwarts hosts a tournament between three schools of magic. Unexpectedly drawn into the competition, Harry faces challenges whose stakes reach beyond the tournament.",
  "As the authorities deny the threat facing the wizarding world, Harry and his friends take their defense lessons into their own hands.",
  "Harry takes private lessons with Dumbledore and pieces together the history behind Voldemort’s rise, while tensions grow inside Hogwarts.",
  "Away from Hogwarts, Harry, Ron, and Hermione follow the clues Dumbledore left behind. Their search takes them across a wizarding world at war.",
];

export const books: Book[] = [volume1, volume2, volume3, volume4, volume5, volume6, volume7].map((raw, index) => {
  const chapters = raw.chapters.map((chapter) => ({
    id: chapter.index,
    title: chapter.title,
    duration: chapter.audio_length_seconds,
    audioUrl: chapter.audio_source,
  })).sort((first, second) => first.id - second.id);

  return {
    id: `harry-potter-tap-${index + 1}`,
    volume: index + 1,
    title: raw.title,
    author: raw.author,
    narrators: raw.narrators,
    genre: "Fantasy",
    synopsis: synopses[index],
    duration: chapters.reduce((total, chapter) => total + chapter.duration, 0),
    chapters,
  };
});
