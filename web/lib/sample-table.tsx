import { Chip, ChipColors } from "@/lib/chip";
import { formatMinor } from "@/lib/money";
import { HOUSE_CLOTH } from "@/lib/palette";
import { PokerTable, SEAT_CHIP, TableAmount } from "@/lib/poker-table";

const PLAYERS = [
  { name: "You", amount: 100_00 },
  { name: "Dana", amount: 150_00 },
  { name: "Omer", amount: 100_00 },
  { name: "Noa", amount: 50_00 },
  { name: "Tal", amount: 100_00 },
  { name: "Roni", amount: 100_00 },
];

export const SAMPLE_NAMES = PLAYERS.map((p) => p.name);
export const SAMPLE_PEOPLE = SAMPLE_NAMES.map((name) => ({ user_id: name, display_name: name }));

/** What a night looks like, for people who haven't signed up yet. */
export function SampleTable() {
  const total = PLAYERS.reduce((sum, p) => sum + p.amount, 0);
  return (
    <div role="img" aria-label="A poker table from above, with what each player bought in for">
      <ChipColors ids={SAMPLE_NAMES}>
        <PokerTable
          felt={HOUSE_CLOTH.felt}
          seats={PLAYERS.map(({ name, amount }) => ({
            key: name,
            chip: <Chip id={name} name={name} size={SEAT_CHIP} />,
            label: (
              <>
                {name}
                <span className="font-medium text-ivory/80">{formatMinor(amount, "USD")}</span>
              </>
            ),
          }))}
        >
          <TableAmount caption="on the table">{formatMinor(total, "USD")}</TableAmount>
        </PokerTable>
      </ChipColors>
    </div>
  );
}
