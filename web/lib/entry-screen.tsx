import { ChipColors } from "@/lib/chip";
import { Oval } from "@/lib/oval";
import { HOUSE_CLOTH } from "@/lib/palette";
import { SAMPLE_NAMES, SAMPLE_PEOPLE, SampleTable } from "@/lib/sample-table";
import { ClothScreen } from "@/lib/screen";

/** The door: logging in or signing up, with the table already waiting behind it. */
export function EntryScreen({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <ClothScreen
      cloth={HOUSE_CLOTH}
      title="PokerNight"
      back={{ href: "/", label: "About PokerNight" }}
      top={
        <>
          <div className="px-9 pb-5 lg:hidden" aria-hidden>
            <ChipColors ids={SAMPLE_NAMES}>
              <Oval people={SAMPLE_PEOPLE} />
            </ChipColors>
          </div>
          <div className="hidden lg:block">
            <SampleTable />
          </div>
        </>
      }
    >
      <div className="mx-auto flex w-full max-w-sm flex-col gap-6 lg:my-auto">
        <h2 className="text-[28px] font-bold tracking-tight">{title}</h2>
        {children}
      </div>
    </ClothScreen>
  );
}
