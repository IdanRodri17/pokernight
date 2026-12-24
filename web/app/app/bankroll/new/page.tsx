import type { Metadata } from "next";

import { EntryForm } from "../entry-form";

export const metadata: Metadata = { title: "Add a game" };

export default function NewEntryPage() {
  return <EntryForm />;
}
