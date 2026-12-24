import type { Metadata } from "next";

import { MyHands } from "./me-media";

export const metadata: Metadata = { title: "Hands" };

export default function MyMediaPage() {
  return <MyHands />;
}
