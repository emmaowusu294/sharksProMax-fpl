// The address of the page "Create a flyer", with the right choice already made.

// The flyer with a whole team and no story.
export const MY_PITCH = "my-pitch";

export interface FlyerWish {
  // The id of a story, or a FixedId of choices.ts.
  story?: string | null;
  // Without it: the newest gameweek.
  gameweek?: number | null;
  // Without it: the team of "This is me".
  team?: number | null;
  // The second team of the Compare flyer.
  other?: number | null;
  month?: string | null;
  // The gameweek of the deadline flyer.
  deadline?: number | null;
}

export function flyerAddress({ story, gameweek, team, other, month, deadline }: FlyerWish): string {
  const params = new URLSearchParams();
  if (gameweek) params.set("gw", `${gameweek}`);
  if (story) params.set("story", story);
  if (team) params.set("team", `${team}`);
  if (other) params.set("with", `${other}`);
  if (month) params.set("month", month);
  if (deadline) params.set("for", `${deadline}`);

  const query = params.toString();
  return query ? `/flyer?${query}` : "/flyer";
}

export function readAddress(params: { get: (name: string) => string | null }): Required<FlyerWish> {
  const number = (name: string, most: number) => {
    const value = Number(params.get(name));
    return Number.isInteger(value) && value > 0 && value <= most ? value : null;
  };

  return {
    gameweek: number("gw", 38),
    story: params.get("story"),
    team: number("team", Number.MAX_SAFE_INTEGER),
    other: number("with", Number.MAX_SAFE_INTEGER),
    month: params.get("month"),
    deadline: number("for", 38),
  };
}
