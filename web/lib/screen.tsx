import Link from "next/link";

import { ICON } from "@/lib/button";
import { Icon } from "@/lib/icons";
import type { Cloth } from "@/lib/palette";
import { type Tab, TabBar } from "@/lib/tab-bar";

export type Back = { href: string; label: string };

type HeaderProps = {
  title: React.ReactNode;
  /** A second line under the title, e.g. the date of a night. */
  subtitle?: React.ReactNode;
  back?: Back;
  action?: React.ReactNode;
};

/** Below a back arrow the title is small and centered; a tab's own title is large. */
function Header({ title, subtitle, back, action }: HeaderProps) {
  if (!back) {
    return (
      <header className="flex min-h-16 items-center justify-between gap-4 px-5 pt-3 pb-1">
        <h1 className="min-w-0 truncate text-[26px] font-bold tracking-tight">{title}</h1>
        {action}
      </header>
    );
  }
  return (
    <header className="grid min-h-14 grid-cols-[2.75rem_1fr_2.75rem] items-center gap-1 px-2 pt-1">
      <Link href={back.href} aria-label={back.label} className={ICON}>
        <Icon name="back" />
      </Link>
      <div className="relative min-w-0 text-center">
        <h1 className="truncate font-semibold">{title}</h1>
        {subtitle && <p className="truncate text-sm text-ivory/80">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

/** A page in the dark room. With `tab` it shows the main navigation. */
export function Screen({
  tab,
  wide = false,
  children,
  ...header
}: HeaderProps & {
  tab?: Tab;
  /** On a computer, use the space next to the phone's single column. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className={`min-h-dvh pt-[env(safe-area-inset-top)] ${tab ? "pb-24 lg:pb-12" : "pb-10"}`}>
      {tab && <TabBar active={tab} />}
      <div className={`mx-auto max-w-lg lg:pt-4 ${wide ? "lg:max-w-5xl" : ""}`}>
        <Header {...header} />
        <main className="flex flex-col gap-6 px-4 pt-3 lg:px-5">{children}</main>
      </div>
    </div>
  );
}

/** A table: its cloth fills the top of the screen, and the rest slides over it. On a
 *  computer the two stand side by side. */
export function ClothScreen({
  cloth,
  top,
  pinned = false,
  children,
  ...header
}: HeaderProps & {
  cloth: Cloth;
  top: React.ReactNode;
  /** Keeps the lower part in view on a phone, while the cloth scrolls behind it. */
  pinned?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,32rem)]">
      <div
        className="cloth pt-[env(safe-area-inset-top)] pb-7 lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:pb-0"
        style={{ "--cloth": cloth.background } as React.CSSProperties}
      >
        <Header {...header} />
        <div className="lg:my-auto">{top}</div>
      </div>
      <main
        className={`-mt-7 flex flex-col gap-6 rounded-t-[30px] bg-room px-5 lg:static lg:mt-0 lg:rounded-none lg:px-7 lg:pt-8 lg:pb-10 ${
          pinned
            ? "sticky bottom-0 z-10 pt-3 pb-[max(env(safe-area-inset-bottom),0.75rem)] shadow-[0_-12px_30px_#0006] lg:shadow-none"
            : "relative pt-6 pb-[max(env(safe-area-inset-bottom),2.5rem)]"
        }`}
      >
        {children}
      </main>
    </div>
  );
}
