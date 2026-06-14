import NextAuth from "next-auth";

import { authConfig } from "./auth.config";

// Next 16 "proxy" convention (the former "middleware"). Uses the edge-safe
// config (no providers); the `authorized` callback in auth.config.ts gates /app.
const { auth } = NextAuth(authConfig);

export default auth;

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
