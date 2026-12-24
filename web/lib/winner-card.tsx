import { Chip } from "@/lib/chip";

/** The moment the app is about: gold foil, for whoever won. */
export function WinnerCard({
  id,
  name,
  line,
  result,
  won = true,
}: {
  id?: string | null;
  name: string;
  /** e.g. "You take the night" */
  line: React.ReactNode;
  /** e.g. "+₪190" */
  result: string;
  /** Without it the same card has no gold: a dark place on the cloth. */
  won?: boolean;
}) {
  return (
    <div
      className={`flex items-center gap-4 rounded-[28px] p-5 ${
        won ? "foil shadow-[0_14px_34px_-14px_#d9a53688]" : "bg-black/25"
      }`}
    >
      <Chip id={id} name={name} size={72} />
      <div className="min-w-0">
        <p className="font-medium">{line}</p>
        <p
          className="leading-tight font-bold tracking-tight whitespace-nowrap"
          // As large as fits next to the chip, also on a narrow phone.
          style={{ fontSize: `min(42px, calc((100vw - 168px) / ${0.62 * result.length}))` }}
        >
          {result}
        </p>
      </div>
    </div>
  );
}
