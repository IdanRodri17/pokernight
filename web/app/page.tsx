import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";

import { LINK, ON_CLOTH, PRIMARY } from "@/lib/button";
import { Chip, ChipColors, Logo } from "@/lib/chip";
import { BOARD_CARD, HandSeat, HandTable, SEAT_CARD } from "@/lib/hand-table";
import { Icon } from "@/lib/icons";
import { linkPreview } from "@/lib/link-preview";
import { formatMinor, netClass, netLabel } from "@/lib/money";
import { CLOTHS, HOUSE_CLOTH } from "@/lib/palette";
import { PlayingCard } from "@/lib/playing-card";
import { SAMPLE_NAMES, SampleTable } from "@/lib/sample-table";

import { LookAround } from "./look-around";

const SOURCE = "https://github.com/IdanRodri17/pokernight";

export async function generateMetadata(): Promise<Metadata> {
  await connection(); // the site's address is only known once it runs, not at build time
  return linkPreview(
    "PokerNight",
    "Run your home poker night: settle up in seconds and keep the lifetime bragging rights.",
  );
}

export default function LandingPage() {
  return (
    <ChipColors ids={SAMPLE_NAMES}>
      <div
        className="cloth pt-[env(safe-area-inset-top)]"
        style={{ "--cloth": HOUSE_CLOTH.background } as React.CSSProperties}
      >
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4 lg:px-10">
          <span className="flex items-center gap-2.5 text-xl font-bold tracking-tight">
            <Logo size={36} /> PokerNight
          </span>
          <Link href="/login" className={ON_CLOTH}>
            Log in
          </Link>
        </header>
        <div className="mx-auto grid max-w-6xl gap-6 px-5 pt-6 pb-10 lg:min-h-[calc(100dvh-5rem)] lg:grid-cols-2 lg:items-center lg:gap-10 lg:px-10 lg:pt-0">
          <div className="text-center lg:text-left">
            <h1 className="text-[min(2.75rem,10vw)] leading-[1.05] font-bold tracking-tight text-balance lg:text-5xl xl:text-6xl">
              Poker night, without the math.
            </h1>
            <p className="mx-auto mt-4 max-w-md text-lg text-pretty text-ivory/90 lg:mx-0">
              Everybody at the table sees who bought in for what. Close the night, and the app
              works out who pays whom.
            </p>
            <div className="mt-7 flex flex-col items-stretch gap-3 sm:flex-row sm:flex-wrap sm:justify-center lg:justify-start">
              <Link href="/signup" className={PRIMARY}>
                Start your table
              </Link>
              <LookAround />
            </div>
            <p className="mt-4 text-[15px] text-ivory/80">Free, and nothing to install.</p>
            <p className="mt-1 text-[15px]">
              <Link href="/winner" className={`${LINK} inline-flex min-h-10 items-center gap-2`}>
                <Icon name="hands" size={20} /> See who won a hand
              </Link>
            </p>
          </div>
          <SampleTable />
        </div>
      </div>

      <main className="mx-auto max-w-6xl px-5 py-12 lg:px-10 lg:py-20">
        <ul className="grid grid-cols-1 gap-10 lg:grid-cols-3 lg:gap-6">
          <Feature
            title="Everyone paid before the cards are packed"
            text="A few payments instead of one between every two players. Tick them off as the money comes in."
          >
            <SamplePayments />
          </Feature>
          <Feature
            title="The hands you'll still talk about in ten years"
            text="Tap in the cards, or take a photo of the table. The app says who won, and keeps it."
          >
            <SampleHand />
          </Feature>
          <Feature
            title="Bragging rights, with proof"
            text="Every night counts: who is up this year, who is on a run, and how you do against each friend."
          >
            <SampleStandings />
          </Feature>
        </ul>

        <section className="mt-14 rounded-[30px] bg-panel px-6 py-8 lg:mt-20 lg:flex lg:items-center lg:justify-between lg:gap-10 lg:px-10 lg:py-10">
          <div>
            <h2 className="text-2xl font-bold tracking-tight lg:text-3xl">
              Made for the friends who won&apos;t install anything
            </h2>
            <ul className="mt-4 grid gap-2.5 text-[17px] text-ivory/90">
              {[
                "Friends without an account can play. The host enters their numbers.",
                "It runs in the browser of any phone, and can sit on your home screen.",
                "Shekels, dollars or euros: every table has its own currency.",
              ].map((point) => (
                <li key={point} className="flex gap-3">
                  <Icon name="check" size={22} className="mt-0.5 text-muted" /> {point}
                </li>
              ))}
            </ul>
          </div>
          <Link href="/signup" className={`${PRIMARY} mt-7 w-full shrink-0 lg:mt-0 lg:w-auto`}>
            Start your table
          </Link>
        </section>
      </main>

      <footer className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-2 px-3 pb-[max(env(safe-area-inset-bottom),2rem)] text-[15px] text-muted lg:px-8">
        <Link href="/privacy" className="px-2 py-2 hover:text-ivory">
          Privacy
        </Link>
        <a href={SOURCE} className="px-2 py-2 hover:text-ivory">
          Source code
        </a>
      </footer>
    </ChipColors>
  );
}

function Feature({
  title,
  text,
  children,
}: {
  title: string;
  text: string;
  children: React.ReactNode;
}) {
  return (
    <li className="flex flex-col">
      <div className="flex h-76 flex-col justify-center overflow-hidden rounded-[30px] bg-panel" aria-hidden>
        {children}
      </div>
      <h2 className="mt-5 text-xl leading-snug font-bold tracking-tight text-balance">{title}</h2>
      <p className="mt-1.5 text-muted">{text}</p>
    </li>
  );
}

function SamplePayments() {
  return (
    <ul className="px-6">
      {[
        { from: "Omer", to: "Dana", amount: 90_00, paid: true },
        { from: "Noa", to: "Dana", amount: 50_00, paid: false },
        { from: "Tal", to: "Roni", amount: 35_00, paid: false },
      ].map(({ from, to, amount, paid }) => (
        <li key={from} className="flex min-h-18 items-center gap-3">
          <span className={`flex items-center gap-1 ${paid ? "opacity-45" : ""}`}>
            <Chip id={from} name={from} size={38} />
            <Icon name="arrow" size={16} className="text-muted" />
            <Chip id={to} name={to} size={38} />
          </span>
          <span className={`flex-1 ${paid ? "text-faint" : ""}`}>
            <span className="block font-semibold">{formatMinor(amount, "USD")}</span>
            <span className="block text-sm text-muted">
              {from} pays {to}
            </span>
          </span>
          {paid && (
            <span className="flex items-center gap-1 text-sm text-muted">
              <Icon name="check" size={17} /> Paid
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

function SampleHand() {
  const cards = (codes: string[], width: number | string) =>
    codes.map((card) => <PlayingCard key={card} card={card} width={width} />);
  return (
    <div
      className="cloth flex h-full flex-col justify-center"
      style={{ "--cloth": CLOTHS[3].background } as React.CSSProperties}
    >
      <HandTable
        board={cards(["KH", "9D", "9C", "4S", "KD"], BOARD_CARD)}
        pot={formatMinor(240_00, "USD")}
        seats={[
          <HandSeat key="Dana" id="Dana" name="Dana" made="Full House" won>
            {cards(["KS", "9H"], SEAT_CARD)}
          </HandSeat>,
        ]}
      />
    </div>
  );
}

function SampleStandings() {
  const standings = [
    { name: "Dana", net: 420_00 },
    { name: "You", net: 185_00 },
    { name: "Roni", net: 40_00 },
    { name: "Omer", net: -210_00 },
  ];
  return (
    <ol className="px-3">
      {standings.map(({ name, net }, i) => (
        <li
          key={name}
          className={`flex items-center gap-3 px-3 ${i === 0 ? "foil mb-1 rounded-3xl py-3.5" : "py-2"}`}
        >
          <span className={`w-4 text-center text-sm ${i === 0 ? "" : "text-faint"}`}>{i + 1}</span>
          <Chip id={name} name={name} size={i === 0 ? 46 : 38} />
          <span className="flex-1 font-medium">{name}</span>
          <span className={i === 0 ? "text-xl font-bold" : `font-semibold ${netClass(net)}`}>
            {netLabel(net, "USD")}
          </span>
        </li>
      ))}
    </ol>
  );
}
