import type { LiveStory } from "./pick";

const KEY = "sharks-seen-stories";
const MOST_TO_REMEMBER = 400;

// After a refresh the stories you already have keep their place, and new ones
// come on top. A story that is no longer true disappears.
export function keepOrder(before: string[], stories: LiveStory[]): LiveStory[] {
  const place = (story: LiveStory) => before.indexOf(story.id);
  const fresh = stories.filter((story) => place(story) === -1);
  const known = stories.filter((story) => place(story) !== -1).sort((a, b) => place(a) - place(b));

  return [...fresh, ...known];
}

// Which stories this phone has not shown before. On the very first visit
// everything would be new, so then nothing gets the mark.
export function findUnseen(ids: string[]): string[] {
  try {
    const seen: string[] = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    const unseen = ids.filter((id) => !seen.includes(id));

    if (unseen.length > 0) {
      localStorage.setItem(KEY, JSON.stringify([...unseen, ...seen].slice(0, MOST_TO_REMEMBER)));
    }

    return seen.length > 0 ? unseen : [];
  } catch {
    // Some private browsing modes block this. Then there are no marks.
    return [];
  }
}
