import type { Metadata } from "next";
import Link from "next/link";

import { Article, Section } from "@/lib/article";
import { LINK } from "@/lib/button";
import { SUPPORT_EMAIL } from "@/lib/contact";
import { Screen } from "@/lib/screen";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <Screen title="Privacy" back={{ href: "/", label: "PokerNight" }}>
      <Article>
        <div>
          <p>
            PokerNight is a companion app for home poker games: track buy-ins, settle up, keep a
            bankroll and save hands. This is what we collect, and why.
          </p>
          <p className="mt-2 text-[15px] text-muted">Last updated 24 December 2026</p>
        </div>

        <Section title="What we collect">
          <p>
            <b>Your account.</b> Your email, your name, and your password as a secure hash. The demo
            needs none of that. After 24 hours it is deleted, with what you put in, as soon as somebody starts a new
            one.
          </p>
          <p>
            <b>What you put in.</b> Tables, planned games and who comes, nights with their buy-ins,
            costs and results, the hands you log, your comments, your bankroll, and any notes you
            add.
          </p>
          <p>
            <b>Photos of hands.</b>{" "}
            {/* Written out: before text with an &apos; the compiler drops an ordinary space. */}
            The photo goes to our card-reading service, which reads the cards. We don&apos;t keep
            the photo, only the cards and the result you choose to save.
          </p>
        </Section>

        <Section title="How we use it">
          <p>
            Only to run the app for you: the ledger, settling up, the standings, your bankroll and
            your hands. We do <b>not</b> sell your data or use it for advertising.
          </p>
        </Section>

        <Section title="Who can see it">
          <p>
            What happens at a table, the players of that table can see: names, answers, buy-ins,
            costs, results, comments and the hands saved there. Your email, your bankroll and your
            own hands are only for you.
          </p>
          <p>
            Whoever has the invite link of a table sees its name, who hosts it and how many play
            there. The host can replace the link at any time.
          </p>
        </Section>

        <Section title="Where it is kept">
          <p>
            In our own database, on a server at a hosting company. Everything travels over HTTPS.
            Cards are read by an external service (PokerVision), which uses the photo for nothing
            else.
          </p>
          <p>
            If you ask for a new password, an email service (Resend) sends you the link. For that it
            gets your email address, and nothing else about you.
          </p>
        </Section>

        <Section title="Your choices">
          <p>
            In the app, under You, you can download everything we know about you, and delete your
            account. You can also{" "}
            <Link href="/delete-account" className={LINK}>
              read what happens when you delete it
            </Link>
            .
          </p>
        </Section>

        <Section title="Contact">
          <p>
            Questions? Write to{" "}
            <a href={`mailto:${SUPPORT_EMAIL}`} className={LINK}>
              {SUPPORT_EMAIL}
            </a>
            .
          </p>
        </Section>
      </Article>
    </Screen>
  );
}
