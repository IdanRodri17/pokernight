import { QRCodeSVG } from "qrcode.react";

import { useMotion } from "../motion";
import { DANIEL, PLAYERS, THURSDAY } from "../people";
import { Headline, Stage } from "../Stage";
import { Table } from "../Table";

/** Whoever really scans the video ends up at the project. */
const LINK = "https://github.com/IdanRodri17/pokernight";

/** A friend scans the code, and sits down. */
export function Join() {
  const { go, past, drop } = useMotion();
  const seated = past(0.6);
  const sheet = go(0.1, 16) - go(0.52, 14);
  return (
    <Stage table={THURSDAY}>
      <Table
        seats={(i) =>
          PLAYERS[i] === DANIEL ? { free: !seated, style: seated ? drop(0.6) : undefined } : {}
        }
      >
        <strong className="text-[30px] leading-[1.1] font-bold tracking-tight">
          {THURSDAY.name}
        </strong>
        <span className="mt-1.5 text-[17px] text-ivory/85">{seated ? 6 : 5} players</span>
      </Table>
      <div className="absolute inset-0 bg-[#0a0a0dbf]" style={{ opacity: 0.6 * sheet }} />
      <Headline sub="It opens in the browser. No app store.">Scan the code, take a seat.</Headline>
      <div
        className="absolute inset-x-0 bottom-0 rounded-t-[30px] bg-panel px-6 pt-6 pb-9"
        style={{ translate: `0 ${(1 - sheet) * 100}%` }}
      >
        <h2 className="mb-4 text-[21px] font-semibold tracking-tight">Invite a friend</h2>
        <div className="flex flex-col items-center gap-3 rounded-3xl bg-ivory px-5 pt-6 pb-4 text-room">
          <QRCodeSVG value={LINK} size={240} fgColor="currentColor" bgColor="transparent" />
          <p className="text-[19px] font-semibold">Scan to sit down</p>
        </div>
      </div>
    </Stage>
  );
}
