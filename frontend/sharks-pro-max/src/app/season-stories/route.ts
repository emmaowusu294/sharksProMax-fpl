import { NextResponse, type NextRequest } from "next/server";
import { pickAbout, pickById, pickPair, pickSeason } from "@/lib/season/pick";
import { getDigest, remember } from "@/lib/season/server";

// The stories about the whole season. Without them (204) every page still shows
// its other stories, so nothing here may ever break a page.
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const nothing = () => new NextResponse(null, { status: 204, headers: { "Cache-Control": "no-store" } });

  try {
    const digest = await getDigest();
    if (!digest) return nothing();

    // Only a team that is in the league.
    const known = (value: string | null | undefined) =>
      digest.teams.find((team) => team.entryId === Number(value) && !team.hasLeft)?.entryId ?? null;
    const me = known(params.get("me"));
    const isNamed = params.has("named");
    const reader = isNamed ? null : me;

    const about = known(params.get("about"));
    const [a, b] = (params.get("pair") ?? "").split("-").map(known);
    const wanted = params.get("wanted");
    // Another page than Home and Stories asks for one thing only.
    const isShort = about !== null || Boolean(a && b);

    const question = JSON.stringify([digest.gameweek, me, isNamed, about, a, b, wanted]);
    const answer = remember(digest, question, () => ({
      gameweek: digest.gameweek,
      lastDay: digest.lastDay,
      days: digest.days[digest.days.length - 1] ?? 7,
      stories: isShort ? [] : pickSeason(digest, me, !isNamed),
      about: about === null ? [] : pickAbout(digest, about, reader),
      pair: a && b ? pickPair(digest, a, b, reader) : null,
      wanted: wanted ? pickById(digest, wanted, me) : null,
    }));
    return NextResponse.json(answer, { headers: { "Cache-Control": "no-store" } });
  } catch (problem) {
    console.warn("The season stories are not possible now.", problem);
    return nothing();
  }
}
