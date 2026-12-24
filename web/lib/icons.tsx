// Line icons in a 24 x 24 box. They take the color of the text around them.

const SHAPES = {
  tables: <path d="M8 6h8a6 6 0 0 1 0 12H8A6 6 0 0 1 8 6zM8 12h8" />,
  money: <path d="M3 17l5.5-6 4 3.5L21 6M15.5 6H21v5.5" />,
  hands: (
    <>
      <rect x="3" y="6" width="10" height="14" rx="2" transform="rotate(-9 8 13)" />
      <rect x="11" y="5" width="10" height="14" rx="2" transform="rotate(9 16 12)" />
    </>
  ),
  percent: (
    <path d="M18.5 5.5l-13 13M4 7a3 3 0 1 0 6 0a3 3 0 1 0-6 0M14 17a3 3 0 1 0 6 0a3 3 0 1 0-6 0" />
  ),
  you: <path d="M8 8a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4.5 20.5a7.5 7.5 0 0 1 15 0" />,
  back: <path d="M15 5l-7 7 7 7" />,
  next: <path d="M9 5l7 7-7 7" />,
  arrow: <path d="M3 12h17M14.5 6.5L20 12l-5.5 5.5" />,
  plus: <path d="M12 5v14M5 12h14" />,
  minus: <path d="M5 12h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  check: <path d="M5 12.5l4.5 4.5L19 7.5" />,
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.5" />,
  settings: (
    <path d="M3 7h9M18 7h3M12 7a3 3 0 1 0 6 0a3 3 0 1 0-6 0M3 17h3M12 17h9M6 17a3 3 0 1 0 6 0a3 3 0 1 0-6 0" />
  ),
  copy: (
    <path d="M9.5 9h9A1.5 1.5 0 0 1 20 10.5v9a1.5 1.5 0 0 1-1.5 1.5h-9A1.5 1.5 0 0 1 8 19.5v-9A1.5 1.5 0 0 1 9.5 9zM5 15h-.5A1.5 1.5 0 0 1 3 13.5v-9A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5" />
  ),
  camera: (
    <path d="M4.5 8H7l1.7-2.6h6.6L17 8h2.5A1.5 1.5 0 0 1 21 9.5v8a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5v-8A1.5 1.5 0 0 1 4.5 8zM8.5 13a3.5 3.5 0 1 0 7 0a3.5 3.5 0 1 0-7 0" />
  ),
  pencil: <path d="M15 5l4 4L8 20H4v-4L15 5zM12.5 7.5l4 4" />,
  trash: <path d="M4 7h16M9.5 7V4h5v3M6.5 7l1 13h9l1-13" />,
  calendar: (
    <path d="M5.5 5.5h13A1.5 1.5 0 0 1 20 7v11.5a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5V7a1.5 1.5 0 0 1 1.5-1.5zM4 10.5h16M8.5 3v4.5M15.5 3v4.5" />
  ),
  download: <path d="M12 4v11M7 10.5l5 5 5-5M5 20h14" />,
  share: <path d="M12 15V3.5M8 7l4-3.5L16 7M7.5 11H5.5v9.5h13V11h-2" />,
  react: (
    <path d="M13 4.5A8 8 0 1 0 19.5 11M8.7 14.5a4 4 0 0 0 6.6 0M9 10h.01M15 10h.01M18.5 2.5v6M15.5 5.5h6" />
  ),
  comment: (
    <path d="M6 4.5h12A2.5 2.5 0 0 1 20.5 7v7a2.5 2.5 0 0 1-2.5 2.5h-6.5L7 20.5v-4H6A2.5 2.5 0 0 1 3.5 14V7A2.5 2.5 0 0 1 6 4.5z" />
  ),
  flame: (
    <path d="M12.5 3c.5 3.5 5 5.5 5 10.5a5.5 5.5 0 0 1-11 0c0-2 .9-3.5 2-4.5.2 1.5.9 2.3 1.8 2.5C10 8.5 10.5 5 12.5 3z" />
  ),
};

export type IconName = keyof typeof SHAPES;

export function Icon({
  name,
  size = 24,
  className = "",
}: {
  name: IconName;
  size?: number;
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={`shrink-0 ${className}`}
    >
      {SHAPES[name]}
    </svg>
  );
}
