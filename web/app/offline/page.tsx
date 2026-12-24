import type { Metadata } from "next";

import { PRIMARY } from "@/lib/button";
import { MessageScreen } from "@/lib/message-screen";

export const metadata: Metadata = { title: "You're offline" };

/** The service worker shows this in place of a page that can't be loaded. */
export default function OfflinePage() {
  return (
    <MessageScreen
      title="You're offline"
      text="Your tables are safe. They'll be back as soon as your connection is."
    >
      {/* An empty address is the page they wanted. It works without any JavaScript, which
          may not have been loaded, and an app on the home screen has no reload button. */}
      <a href="" className={PRIMARY}>
        Try again
      </a>
    </MessageScreen>
  );
}
