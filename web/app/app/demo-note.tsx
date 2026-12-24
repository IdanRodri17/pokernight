"use client";

import Link from "next/link";

import { LINK } from "@/lib/button";
import { useMe } from "@/lib/use-me";

/** For whoever is only looking around: nothing here is real, and nothing stays. */
export function DemoNote() {
  const { data: me } = useMe();
  if (!me?.is_demo) return null;
  return (
    <p className="px-1 text-[15px] text-pretty text-muted">
      This is a demo with made-up friends, gone in a day.{" "}
      <Link href="/signup" className={LINK}>
        Sign up
      </Link>{" "}
      to start your own table.
    </p>
  );
}
