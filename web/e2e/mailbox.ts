import { type AddressInfo, createServer, type Server, type Socket } from "node:net";

export type Email = { to: string; text: string };

/** The smallest mail server that works: it takes every email and keeps it. */
export class Mailbox {
  readonly emails: Email[] = [];
  private readonly server: Server = createServer((socket) => this.talk(socket));

  open(port: number): Promise<AddressInfo> {
    return new Promise((resolve, reject) => {
      this.server.once("error", reject);
      // Without a host it also hears "localhost" where that means ::1.
      this.server.listen(port, () => resolve(this.server.address() as AddressInfo));
    });
  }

  close(): Promise<void> {
    return new Promise((resolve) => this.server.close(() => resolve()));
  }

  private talk(socket: Socket) {
    let waiting = "";
    let to = "";
    let inMessage = false;
    const say = (line: string) => socket.write(`${line}\r\n`);
    socket.setEncoding("utf8");
    socket.on("error", () => {}); // the API hung up
    socket.on("data", (chunk: string) => {
      waiting += chunk;
      for (;;) {
        const end = inMessage ? "\r\n.\r\n" : "\r\n";
        const at = waiting.indexOf(end);
        if (at < 0) return;
        const part = waiting.slice(0, at);
        waiting = waiting.slice(at + end.length);
        if (inMessage) {
          // Long lines arrive in pieces that end in "=" (quoted-printable).
          this.emails.push({ to, text: part.replaceAll("=\r\n", "") });
          inMessage = false;
          say("250 Got it");
          continue;
        }
        const command = part.slice(0, 4).toUpperCase();
        if (command === "RCPT") to = part.match(/<(.+)>/)?.[1] ?? "";
        if (command === "DATA") {
          inMessage = true;
          say("354 Go on");
        } else if (command === "QUIT") {
          say("221 Bye");
          socket.end();
        } else {
          say("250 OK");
        }
      }
    });
    say("220 mailbox");
  }
}
