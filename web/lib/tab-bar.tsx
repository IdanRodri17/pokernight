import Link from "next/link";

import { Logo } from "@/lib/chip";
import { Icon } from "@/lib/icons";

const TABS = [
  { key: "tables", label: "Tables", href: "/app" },
  { key: "money", label: "Money", href: "/app/bankroll" },
  { key: "hands", label: "Hands", href: "/app/me/media" },
  { key: "you", label: "You", href: "/app/me/settings" },
] as const;

export type Tab = (typeof TABS)[number]["key"];

/** The four parts of the app: at the thumb on a phone, along the top on a computer. */
export function TabBar({ active }: { active: Tab }) {
  return (
    <nav
      aria-label="Main"
      className="fixed inset-x-0 bottom-0 z-20 bg-room pb-[max(env(safe-area-inset-bottom),0.5rem)] shadow-[0_-1px_0_#ffffff12] lg:static lg:pb-0 lg:shadow-[0_1px_0_#ffffff12]"
    >
      <div className="mx-auto flex max-w-lg justify-around px-3 pt-2 lg:max-w-5xl lg:justify-start lg:gap-2 lg:px-8 lg:py-3">
        <Link
          href="/app"
          className="mr-auto hidden items-center gap-2.5 text-lg font-bold tracking-tight lg:flex"
        >
          <Logo size={32} />
          PokerNight
        </Link>
        {TABS.map((tab) => (
          <Link
            key={tab.key}
            href={tab.href}
            aria-current={tab.key === active ? "page" : undefined}
            className={`flex min-h-13 w-18 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-medium transition lg:min-h-11 lg:w-auto lg:flex-row lg:gap-2 lg:rounded-full lg:px-4 lg:text-sm ${
              tab.key === active ? "text-ivory lg:bg-panel" : "text-faint hover:text-ivory"
            }`}
          >
            <Icon name={tab.key} size={24} />
            {tab.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
