"use client";

import Link from "next/link";

import { Chip } from "@/lib/chip";
import { useMe } from "@/lib/use-me";

/** Me, in the corner of the home screen. */
export function MyChip() {
  const { data: me } = useMe();
  return (
    <Link href="/app/me/settings" aria-label="Your settings" className="size-10 rounded-full">
      {me && <Chip id={me.id} name={me.display_name} size={40} />}
    </Link>
  );
}
