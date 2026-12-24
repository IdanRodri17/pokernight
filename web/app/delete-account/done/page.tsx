import type { Metadata } from "next";
import Link from "next/link";

import { SECONDARY } from "@/lib/button";
import { MessageScreen } from "@/lib/message-screen";

export const metadata: Metadata = { title: "Account deleted" };

export default function AccountDeletedPage() {
  return (
    <MessageScreen
      title="Your account is deleted"
      text="Thank you for playing. If you ever want to start again, your email is free to sign up with."
    >
      <Link href="/" className={SECONDARY}>
        Go to PokerNight
      </Link>
    </MessageScreen>
  );
}
