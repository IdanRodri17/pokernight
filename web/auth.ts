import NextAuth, { CredentialsSignin } from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { authConfig } from "./auth.config";

// Server-side base URL for the API. In Docker the web container reaches the API
// by its service name; locally it's just localhost.
const API_URL = process.env.API_INTERNAL_URL ?? "http://localhost:8000";

class TooManyAttempts extends CredentialsSignin {
  code = "too_many_attempts";
}

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize(credentials) {
        const res = await fetch(`${API_URL}/auth/login`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: credentials?.email,
            password: credentials?.password,
          }),
        });
        // `null` tells people their password is wrong, so not when the API is broken.
        if (res.status >= 500) throw new Error(`The API answered a login with ${res.status}`);
        if (res.status === 429) throw new TooManyAttempts();
        if (!res.ok) return null;
        const data = await res.json();
        return {
          id: data.user.id,
          email: data.user.email,
          name: data.user.display_name,
          accessToken: data.access_token,
        };
      },
    }),
  ],
});
