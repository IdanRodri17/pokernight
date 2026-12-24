import type { NextAuthConfig } from "next-auth";

/**
 * Edge-safe Auth.js config (no providers) — shared by middleware and the full
 * server config in auth.ts. The `authorized` callback gates the protected app.
 */
export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 }, // same as the API's TOKEN_TTL
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        token.userId = user.id;
        token.accessToken = user.accessToken;
      }
      return token;
    },
    session({ session, token }) {
      if (token.userId) session.user.id = token.userId as string;
      session.accessToken = token.accessToken as string | undefined;
      return session;
    },
    authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = Boolean(auth?.user);
      const isOnApp = nextUrl.pathname.startsWith("/app");
      if (isOnApp) return isLoggedIn; // unauthenticated -> redirect to /login
      return true; // every other route is public (landing, login, signup, winner)
    },
  },
  providers: [], // real provider is added in auth.ts (keeps middleware edge-safe)
} satisfies NextAuthConfig;
