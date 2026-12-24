import type { Metadata } from "next";

import { Logo } from "@/lib/chip";
import { Screen } from "@/lib/screen";

import { InstallPrompt } from "../install-prompt";
import { DemoNote } from "./demo-note";
import { Groups } from "./groups";
import { MyChip } from "./my-chip";

export const metadata: Metadata = { title: "Tables" };

export default function AppHome() {
  return (
    <Screen
      tab="tables"
      wide
      title={
        <>
          <span className="flex items-center gap-2.5 text-xl lg:hidden">
            <Logo size={36} /> PokerNight
          </span>
          <span className="hidden lg:inline">Your tables</span>
        </>
      }
      action={<MyChip />}
    >
      <DemoNote />
      <InstallPrompt />
      <Groups />
    </Screen>
  );
}
