import type { Metadata } from "next";

import { LINK } from "@/lib/button";
import { Screen } from "@/lib/screen";

export const metadata: Metadata = { title: "Privacy" };

export default function PrivacyPage() {
  return (
    <Screen title="Privacy" back={{ href: "/", label: "PokerNight" }}>
      <article className="flex flex-col gap-7 px-2 pb-6 text-[17px] leading-relaxed text-ivory/90">
        <div>
          <p>
            PokerNight is a companion app for home poker games: track buy-ins, settle up, keep a
            bankroll and save hands. This is what we collect, and why.
          </p>
          <p className="mt-2 text-[15px] text-muted">Last updated 20 June 2026</p>
        </div>

        <Section title="What we collect">
          <p>
            <b>Your account.</b> Your email, your name, and your password as a secure hash.
          </p>
          <p>
            <b>What you put in.</b> Tables, nights with their buy-ins and results, the hands you
            log, your bankroll, and any notes you add.
          </p>
          <p>
            <b>Photos of hands.</b> The photo goes to our card-reading service, which reads the
            cards. We don&apos;t keep the photo, only the cards and the result you choose to save.
          </p>
        </Section>

        <Section title="How we use it">
          <p>
            Only to run the app for you: the ledger, settling up, the standings, your bankroll and
            your hands. We do <b>not</b> sell your data or use it for advertising.
          </p>
        </Section>

        <Section title="Where it is kept">
          <p>
            Your data is stored in our database, passwords are hashed, and everything is served over
            HTTPS. The app is hosted on Render. Cards are read by an external service
            (PokerVision), which uses the photo for nothing else.
          </p>
        </Section>

        <Section title="Your choices">
          <p>
            You can change or delete your hands, nights and bankroll entries at any time in the app.
            To delete your account and the data that belongs to it, contact us.
          </p>
        </Section>

        <Section title="Contact">
          <p>
            Questions, or an account to delete:{" "}
            <a href="mailto:support@pokernight.app" className={LINK}>
              support@pokernight.app
            </a>
          </p>
        </Section>

        <p className="text-sm text-muted">
          This is a plain-language summary, not legal advice. If your use grows, consider a
          lawyer-reviewed policy.
        </p>
      </article>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-xl font-bold tracking-tight text-ivory">{title}</h2>
      <div className="flex flex-col gap-3 [&_b]:font-semibold [&_b]:text-ivory">{children}</div>
    </section>
  );
}
