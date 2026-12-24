import type { Metadata } from "next";

import { Settings } from "./settings";

export const metadata: Metadata = { title: "You" };

export default function SettingsPage() {
  return <Settings />;
}
