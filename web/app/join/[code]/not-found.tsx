import Link from "next/link";

import { PRIMARY } from "@/lib/button";
import { MessageScreen } from "@/lib/message-screen";

export default function InviteNotFound() {
  return (
    <MessageScreen
      title="This invite no longer works"
      text="The host may have replaced it. Ask them for a new one."
    >
      <Link href="/" className={PRIMARY}>
        Go to PokerNight
      </Link>
    </MessageScreen>
  );
}
