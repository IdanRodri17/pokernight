import type { Metadata } from "next";
import Link from "next/link";

import { PRIMARY } from "@/lib/button";
import { MessageScreen } from "@/lib/message-screen";

export const metadata: Metadata = { title: "Page not found" };

export default function NotFound() {
  return (
    <MessageScreen title="This page doesn't exist" text="The link may be old, or mistyped.">
      <Link href="/" className={PRIMARY}>
        Go to PokerNight
      </Link>
    </MessageScreen>
  );
}
