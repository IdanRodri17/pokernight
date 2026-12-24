import { interpolate } from "remotion";

import { Icon } from "@/lib/icons";
import { BOARD_CARD, HandSeat, HandTable, SEAT_CARD } from "@/lib/hand-table";
import { PlayingCard } from "@/lib/playing-card";

import { useMotion } from "../motion";
import { FAMILY, IDAN, OMER } from "../people";
import { Headline, Stage } from "../Stage";

const BOARD = ["7H", "8H", "QS", "9H", "3C"];
const FLUSH = ["AH", "KH"];
const STRAIGHT = ["JC", "10C"];

/** How the cards lie on the real table: not straight. */
const LYING = [-4, 3, -2, 5, -3];

const SHOT = 0.27;
const RESULT = 0.5;

/** One photo of the cards, and nobody has to argue. */
export function Winner() {
  const { frame, at, past, go, rise } = useMotion();
  const taken = past(SHOT);
  const flash = interpolate(frame, [at(SHOT) - 2, at(SHOT), at(SHOT) + 12], [0, 1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });
  const won = past(RESULT);
  const cards = (codes: string[], width: number | string) =>
    codes.map((card) => <PlayingCard key={card} card={card} width={width} />);

  return (
    <Stage table={FAMILY}>
      <Headline sub="It reads the cards and knows the rules.">Who won? Just take a photo.</Headline>

      {!taken && (
        <div className="absolute inset-x-5 top-[215px] bottom-16" style={rise(0.06)}>
          <div
            className="absolute inset-x-0 top-9 flex flex-col items-center gap-7"
            style={{ rotate: "-5deg" }}
          >
            {[STRAIGHT, BOARD, FLUSH].map((row, r) => (
              <div key={r} className="flex gap-2">
                {row.map((card, i) => (
                  <span key={card} style={{ rotate: `${LYING[(i + r) % 5]}deg` }}>
                    <PlayingCard card={card} width={62} />
                  </span>
                ))}
              </div>
            ))}
          </div>
          <Finder size={1 - 0.04 * go(0.12, 20)} />
          <span className="absolute bottom-4 left-1/2 grid size-17 -translate-x-1/2 place-items-center rounded-full bg-ivory text-room">
            <Icon name="camera" size={32} />
          </span>
        </div>
      )}

      {taken && (
        <div className="absolute inset-x-0 top-[218px]">
          <HandTable
            board={cards(BOARD, BOARD_CARD)}
            seats={[
              <HandSeat
                key="flush"
                id={IDAN.user_id}
                name={IDAN.display_name}
                made={won ? "Flush" : null}
                won={won}
              >
                {cards(FLUSH, SEAT_CARD)}
              </HandSeat>,
              <HandSeat
                key="straight"
                id={OMER.user_id}
                name={OMER.display_name}
                made={won ? "Straight" : null}
                won={false}
              >
                {cards(STRAIGHT, SEAT_CARD)}
              </HandSeat>,
            ]}
          />
          {won && (
            <div className="px-7 pt-3" style={rise(RESULT + 0.03)}>
              <p className="text-[34px] leading-tight font-bold tracking-tight">Idan wins</p>
              <p className="text-[21px] text-ivory/85">A flush beats a straight. Sorry, Omer.</p>
            </div>
          )}
        </div>
      )}
      <div className="absolute inset-0 bg-ivory" style={{ opacity: flash }} />
    </Stage>
  );
}

/** The corners of a camera's picture. */
function Finder({ size }: { size: number }) {
  const corner = "absolute size-11 border-ivory";
  return (
    <div className="absolute inset-0" style={{ scale: String(size) }}>
      <i className={`${corner} top-0 left-0 rounded-tl-3xl border-t-4 border-l-4`} />
      <i className={`${corner} top-0 right-0 rounded-tr-3xl border-t-4 border-r-4`} />
      <i className={`${corner} bottom-0 left-0 rounded-bl-3xl border-b-4 border-l-4`} />
      <i className={`${corner} right-0 bottom-0 rounded-br-3xl border-r-4 border-b-4`} />
    </div>
  );
}
