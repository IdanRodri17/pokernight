import Link from "next/link";

import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy — PokerNight",
};

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="mb-2 text-sm font-semibold text-neutral-400">{title}</h2>
      <div className="space-y-2 text-sm leading-relaxed text-neutral-300">{children}</div>
    </section>
  );
}

export default function PrivacyPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col gap-6 px-6 py-10">
      <Link href="/" className="text-sm text-neutral-500 hover:text-neutral-300">
        ← PokerNight
      </Link>
      <div>
        <h1 className="text-2xl font-bold tracking-tight">🔒 Privacy Policy</h1>
        <p className="mt-1 text-xs text-neutral-500">Last updated 20 June 2026</p>
      </div>

      <p className="text-sm leading-relaxed text-neutral-300">
        PokerNight is a companion app for home poker games — track buy-ins, settle up,
        keep a bankroll, and save hands. This policy explains what we collect and why.
      </p>

      <Section title="What we collect">
        <p>
          <span className="text-neutral-100">Account</span> — your email, display name, and a
          securely hashed password.
        </p>
        <p>
          <span className="text-neutral-100">Content you create</span> — groups, sessions and
          their buy-ins/results, logged hands, bankroll entries, and any notes you add.
        </p>
        <p>
          <span className="text-neutral-100">Hand photos</span> — when you log a hand, the photo
          is sent to our card-detection service to read the cards. We don&apos;t keep the photo;
          we store only the cards and result you choose to save.
        </p>
      </Section>

      <Section title="How we use it">
        <p>
          Only to run the app&apos;s features for you — the ledger, settlement, leaderboard,
          bankroll, and hand history. We do <span className="text-neutral-100">not</span> sell your
          data or use it for advertising.
        </p>
      </Section>

      <Section title="Storage & security">
        <p>
          Your data is stored in our database, passwords are hashed, and everything is served
          over HTTPS. The app is hosted on Render; card detection is performed by an external
          service (PokerVision) that processes the photo only to read the cards.
        </p>
      </Section>

      <Section title="Your choices">
        <p>
          You can edit or delete your hands, sessions, and bankroll entries at any time in the
          app. To delete your account and associated data, contact us.
        </p>
      </Section>

      <Section title="Contact">
        <p>
          Questions or deletion requests:{" "}
          <span className="text-emerald-300">support@pokernight.app</span>.
        </p>
      </Section>

      <p className="text-xs leading-relaxed text-neutral-600">
        This is a plain-language summary, not legal advice. If your use grows, consider a
        lawyer-reviewed policy.
      </p>
    </main>
  );
}
