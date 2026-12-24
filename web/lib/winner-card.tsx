import { Chip } from "@/lib/chip";

/** The moment the app is about: gold foil, for whoever won. */
export function WinnerCard({
  id,
  name,
  line,
  result,
}: {
  id?: string | null;
  name: string;
  /** e.g. "You take the night" */
  line: React.ReactNode;
  /** e.g. "+₪190" or "Full House" */
  result: string;
}) {
  return (
    <div className="foil flex items-center gap-4 rounded-[28px] p-5 shadow-[0_14px_34px_-14px_#d9a53688]">
      <Chip id={id} name={name} size={72} />
      <div className="min-w-0">
        <p className="font-medium">{line}</p>
        <p
          className={`leading-tight font-bold tracking-tight ${
            result.length <= 8 ? "text-[42px]" : "text-3xl"
          }`}
        >
          {result}
        </p>
      </div>
    </div>
  );
}
