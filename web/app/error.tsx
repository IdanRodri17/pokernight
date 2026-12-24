"use client";

import Link from "next/link";
import { useEffect } from "react";

import { PRIMARY, SECONDARY } from "@/lib/button";
import { MessageScreen } from "@/lib/message-screen";

/** The last resort: a bug or an outage that no screen handled itself. */
export default function ErrorPage({
  error,
  unstable_retry,
}: {
  error: Error & { digest?: string };
  unstable_retry: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <MessageScreen title="Something went wrong" text="It isn't you. Your results are safe.">
      <button type="button" onClick={() => unstable_retry()} className={PRIMARY}>
        Try again
      </button>
      <Link href="/app" className={SECONDARY}>
        Your tables
      </Link>
      {error.digest && <p className="mt-2 text-sm text-faint">Error code {error.digest}</p>}
    </MessageScreen>
  );
}
