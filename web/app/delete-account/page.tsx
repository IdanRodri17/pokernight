import type { Metadata } from "next";
import Link from "next/link";

import { Article, Section } from "@/lib/article";
import { LINK, PRIMARY } from "@/lib/button";
import { SUPPORT_EMAIL } from "@/lib/contact";
import { Screen } from "@/lib/screen";

export const metadata: Metadata = {
  title: "Delete your account",
  description: "How to delete your PokerNight account, and what happens to your data.",
};

/** The app stores want this page to work for people who don't have the app any more. */
export default function DeleteAccountPage() {
  return (
    <Screen title="Delete your account" back={{ href: "/", label: "PokerNight" }}>
      <Article>
        <Section title="How to do it">
          <p>
            Log in to PokerNight, open <b>You</b> and tap <b>Delete my account</b>. It asks for your
            password, and then it happens at once. You can download your data there first.
          </p>
          <Link href="/app/me/settings" className={`${PRIMARY} self-start`}>
            Open my account
          </Link>
          <p>
            Can&apos;t log in? Write to{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className={LINK}>
              {SUPPORT_EMAIL}
            </a>{" "}
            from the email address of your account, and we&apos;ll delete it for you.
          </p>
        </Section>

        <Section title="What is deleted">
          <p>
            Your email, your name and your password. The games you added yourself, the hands in your
            own folder and their pictures. Your comments, your reactions and your answers to planned
            games. Tables where nobody else has an account, with everything in them.
          </p>
        </Section>

        <Section title="What stays">
          <p>
            Nights you played with others, what you paid for there, and hands you saved at their
            tables. They are part of their results too. Your name there becomes “Deleted player”.
          </p>
          <p>Backups can hold a copy for up to 30 days. After that it&apos;s gone there too.</p>
        </Section>
      </Article>
    </Screen>
  );
}
