import type { GameNight } from "./game-nights";

// Nobody plans when a home game ends, but calendars want to know.
const LENGTH_MS = 5 * 60 * 60 * 1000;

/** `20270107T183000Z`, the form calendars read. */
const stamp = (at: Date) => at.toISOString().replace(/[-:]|\.\d{3}/g, "");

function event(night: GameNight, page: string) {
  const start = new Date(night.starts_at);
  return {
    title: `Poker: ${night.group_name}`,
    start: stamp(start),
    end: stamp(new Date(start.getTime() + LENGTH_MS)),
    location: night.location ?? "",
    details: [night.notes, page].filter(Boolean).join("\n\n"),
  };
}

/** Opens Google Calendar with the game filled in. `page` is the group's address. */
export function googleCalendarUrl(night: GameNight, page: string): string {
  const { title, start, end, location, details } = event(night, page);
  const query = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${start}/${end}`,
    location,
    details,
  });
  return `https://calendar.google.com/calendar/render?${query}`;
}

/** The game as an .ics file (RFC 5545), for Apple Calendar, Outlook and the others. */
export function icsFile(night: GameNight, page: string, now = new Date()): string {
  const { title, start, end, location, details } = event(night, page);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//PokerNight//PokerNight//EN",
    "BEGIN:VEVENT",
    `UID:${night.id}@pokernight`, // the same id, so adding it twice updates it
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${escape(title)}`,
    `LOCATION:${escape(location)}`,
    `DESCRIPTION:${escape(details)}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ]
    .map((line) => `${fold(line)}\r\n`)
    .join("");
}

const escape = (text: string) => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n");

/** A line holds at most 75 bytes; a longer one goes on after a line break and a space. */
function fold(line: string): string {
  const encoder = new TextEncoder();
  let folded = "";
  let bytes = 0;
  for (const char of line) {
    const size = encoder.encode(char).length;
    if (bytes + size > 75) {
      folded += "\r\n ";
      bytes = 1;
    }
    folded += char;
    bytes += size;
  }
  return folded;
}
