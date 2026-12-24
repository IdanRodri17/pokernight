import { SUITS, cardName, parseCard } from "@/lib/cards";

/** A playing card, drawn so the rank and suit are readable even at a small size. */
export function PlayingCard({
  card,
  width = 48,
  className = "",
}: {
  card: string;
  width?: number | string;
  className?: string;
}) {
  const known = parseCard(card);
  const suit = known && SUITS[known.suit];
  return (
    <svg
      viewBox="0 0 50 70"
      role="img"
      aria-label={cardName(card)}
      style={{ width }}
      className={`aspect-[5/7] shrink-0 rounded-[12%/9%] shadow-[0_1px_3px_#0008] ${className}`}
    >
      <rect width="50" height="70" className="fill-card" />
      {known && suit && (
        <g className={suit.red ? "fill-card-red" : "fill-card-black"}>
          <text
            x="5"
            y="27"
            fontSize="28"
            fontWeight="700"
            letterSpacing={known.rank === "10" ? "-2.5" : "-1"}
          >
            {known.rank}
          </text>
          <path d={suit.path} transform="translate(14 33) scale(1.4)" />
        </g>
      )}
    </svg>
  );
}

/** Cards next to each other, as on the table. */
export function CardRow({ cards, width }: { cards: string[]; width?: number | string }) {
  return (
    <span className="flex gap-1.5">
      {cards.map((card, i) => (
        <PlayingCard key={i} card={card} width={width} />
      ))}
    </span>
  );
}
