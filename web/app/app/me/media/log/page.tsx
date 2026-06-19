import { HandLogger } from "@/lib/hand-logger";

export default function LogPersonalHandPage() {
  return <HandLogger target={{ kind: "personal" }} />;
}
