import NextAuth from "next-auth";
import type { NextFetchEvent, NextRequest } from "next/server";

import { authConfig } from "./auth.config";
import { withoutRenewal } from "./lib/fixed-session";

// Next 16 "proxy" convention (the former "middleware"). Uses the edge-safe
// config (no providers); the `authorized` callback in auth.config.ts gates /app.
// Auth.js supports this call, its types just don't list it.
const gate = NextAuth(authConfig).auth as unknown as (
  request: NextRequest,
  event: NextFetchEvent,
) => Promise<Response>;

export default async function proxy(request: NextRequest, event: NextFetchEvent) {
  return withoutRenewal(await gate(request, event));
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
