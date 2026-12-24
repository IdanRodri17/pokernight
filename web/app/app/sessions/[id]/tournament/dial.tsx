const SPOTS = { pathLength: 36, strokeDasharray: ".56 .44" };
const EDGE = { cx: 50, cy: 50, r: 44, fill: "none", strokeWidth: 8.5 };

/** A chip as large as the screen allows. The spots on its edge run out with the time:
 *  `left` goes from 1 to 0. */
export function Dial({ left, children }: { left: number; children: React.ReactNode }) {
  return (
    <div className="relative grid size-(--dial) shrink-0 place-items-center text-center">
      <svg viewBox="0 0 100 100" aria-hidden className="absolute inset-0 -rotate-90">
        <mask id="time-left">
          <circle
            {...EDGE}
            stroke="#fff"
            strokeWidth="12"
            pathLength="1"
            strokeDasharray={`${left} 1`}
            strokeDashoffset={left - 1}
          />
        </mask>
        <circle cx="50" cy="50" r="50" className="fill-black/20" />
        <circle {...EDGE} {...SPOTS} className="stroke-ivory/15" />
        <circle {...EDGE} {...SPOTS} className="stroke-ivory" mask="url(#time-left)" />
        <circle cx="50" cy="50" r="37.5" className="fill-black/15 stroke-ivory/30" strokeWidth=".5" />
      </svg>
      <div className="relative">{children}</div>
    </div>
  );
}
