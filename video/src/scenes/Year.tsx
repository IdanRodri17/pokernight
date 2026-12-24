import { type Month, MonthBars } from "@/app/app/recap/month-bars";
import { Chip } from "@/lib/chip";
import { WinnerCard } from "@/lib/winner-card";

import { useMotion } from "../motion";
import { DANA, IDAN, THURSDAY } from "../people";
import { Headline, Stage } from "../Stage";

const YEAR = [150, 320, 35, -75, 110, 0, -60, -95, 240, -50, 155, 230];
const GAMES = [1, 1, 1, 2, 1, 0, 1, 2, 2, 1, 2, 2];
const MONTHS: Month[] = YEAR.map((net, i) => ({ net: net * 100, games: GAMES[i] }));

/** What came of a whole year. */
export function Year() {
  const { between, rise } = useMotion();
  const facts = [
    { label: "Best run", value: "3 wins in a row" },
    { label: "Most nights with", value: DANA.display_name, chip: DANA },
  ];
  return (
    <Stage table={THURSDAY}>
      <Headline>And your whole year in poker.</Headline>
      <div className="absolute inset-x-5 top-[176px]">
        <div style={rise(0.1)}>
          <WinnerCard
            id={IDAN.user_id}
            name={IDAN.display_name}
            line="11 of 16 games won"
            result="+₪960"
          />
        </div>
        <dl className="mt-5 grid grid-cols-2 gap-4 px-1.5" style={rise(0.18)}>
          {facts.map(({ label, value, chip }) => (
            <div key={label}>
              <dt className="text-[17px] text-ivory/80">{label}</dt>
              <dd className="flex items-center gap-2 text-[21px] font-semibold">
                {chip && <Chip id={chip.user_id} name={chip.display_name} size={28} />}
                {value}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className="absolute inset-x-0 bottom-0 rounded-t-[30px] bg-room px-5 pt-6 pb-11" style={rise(0.2, 120)}>
        <div style={{ clipPath: `inset(0 ${100 * (1 - between(0.26, 0.5))}% 0 0 round 24px)` }}>
          <MonthBars months={MONTHS} currency="ILS" />
        </div>
      </div>
    </Stage>
  );
}
