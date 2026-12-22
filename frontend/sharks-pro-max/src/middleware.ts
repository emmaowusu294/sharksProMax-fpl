import { NextResponse, type NextRequest } from "next/server";
import { API_ORIGIN } from "@/lib/api-origin";

// The browser asks OUR website for /api/..., and this file passes the request
// on to the real API on Azure. This is called a rewrite.
//
// Why: the login cookie then belongs to our own website. Before, it belonged
// to the Azure address, and iPhones block cookies from other websites.
export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const headers = new Headers(request.headers);

  // The API now only sees Vercel's address, so we tell it who the visitor is.
  // Vercel writes x-forwarded-for itself, so visitors cannot fake it.
  const visitor =
    request.headers.get("x-forwarded-for")?.split(",")[0].trim() ?? "";

  // The secret proves to the API that this message came from our website.
  // "set" also replaces anything a visitor put in these headers.
  headers.set("X-Sharks-Visitor-Address", visitor);
  headers.set("X-Sharks-Proxy-Key", process.env.SHARKS_PROXY_SECRET ?? "");

  return NextResponse.rewrite(new URL(`${pathname}${search}`, API_ORIGIN), {
    request: { headers },
  });
}

// Only run for API calls, not for pages or pictures.
export const config = {
  matcher: "/api/:path*",
};
