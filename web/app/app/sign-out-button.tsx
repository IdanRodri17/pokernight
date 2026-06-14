"use client";

import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";

export function SignOutButton() {
  const router = useRouter();
  return (
    <button
      onClick={async () => {
        // Sign out without Auth.js's own redirect (which resolved the host to
        // 0.0.0.0), then navigate client-side on the real origin.
        await signOut({ redirect: false });
        router.push("/login");
      }}
      className="rounded-lg border border-neutral-700 px-5 py-2.5 text-sm font-medium text-neutral-300 transition hover:bg-neutral-900"
    >
      Sign out
    </button>
  );
}
