// The address of the page "Create a flyer", with the right choice already made.

export interface FlyerWish {
  // The id of a story, or one of FIXED in choices.ts.
  story?: string | null;
  // Without it: the newest gameweek.
  gameweek?: number | null;
  // Without it: the team of "This is me".
  team?: number | null;
  month?: string | null;
  // The gameweek of the deadline flyer.
  deadline?: number | null;
}

export function flyerAddress({ story, gameweek, team, month, deadline }: FlyerWish): string {
  const params = new URLSearchParams();
  if (gameweek) params.set("gw", `${gameweek}`);
  if (story) params.set("story", story);
  if (team) params.set("team", `${team}`);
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
    month: params.get("month"),
    deadline: number("for", 38),
  };
}
