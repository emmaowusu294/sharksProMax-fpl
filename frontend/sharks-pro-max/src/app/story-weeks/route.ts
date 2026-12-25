import { NextResponse, type NextRequest } from "next/server";
import { getHistory } from "@/lib/story-history";

// Every finished gameweek for the stories, in one answer.
export async function GET(request: NextRequest) {
  // Looking at the request tells Next.js to run this for every visit, and not
  // once while the website is being built.
  request.headers.get("accept");

  try {
    return NextResponse.json(await getHistory(), { headers: { "Cache-Control": "no-store" } });
  } catch {
    // The pages still work without the past, with fewer stories.
    return NextResponse.json({ message: "The older gameweeks are not available." }, { status: 503 });
  }
}
