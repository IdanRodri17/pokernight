"use client";

import Link from "next/link";

import { SECONDARY, SMALL } from "@/lib/button";
import { HandGallery, type HandSummary } from "@/lib/hand-gallery";
import { Icon } from "@/lib/icons";
import { Screen } from "@/lib/screen";
import { Empty, ErrorNote, Loading } from "@/lib/states";
import { useApi } from "@/lib/use-api";

export function MyHands() {
  const { data: hands, error } = useApi<HandSummary[]>("/me/hands");

  return (
    <Screen
      wide
      tab="hands"
      title="Hands"
      action={
        <Link href="/app/me/media/log" className={SMALL}>
          <Icon name="plus" size={18} /> Log a hand
        </Link>
      }
    >
      <Link href="/app/odds" className={SECONDARY}>
        <Icon name="percent" size={20} /> See who&apos;s ahead
      </Link>
      {error ? (
        <ErrorNote>{error.message}</ErrorNote>
      ) : !hands ? (
        <Loading />
      ) : hands.length === 0 ? (
        <Empty title="The hands you want to remember">
          Log one here, or tick &ldquo;Keep it in my hands too&rdquo; when you log one at a table.
        </Empty>
      ) : (
        <HandGallery hands={hands} />
      )}
    </Screen>
  );
}
