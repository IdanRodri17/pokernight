import type { Metadata, Viewport } from "next";
import { Rubik } from "next/font/google";

import "./globals.css";
import { Providers } from "./providers";
import { ServiceWorkerRegister } from "./sw-register";

const rubik = Rubik({ subsets: ["latin", "hebrew"], variable: "--font-rubik" });

export const metadata: Metadata = {
  title: { default: "PokerNight", template: "%s · PokerNight" },
  description:
    "Run your home poker night: settle up in seconds and keep the lifetime bragging rights.",
  applicationName: "PokerNight",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "PokerNight" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#191a1f",
  colorScheme: "dark",
  viewportFit: "cover", // a table's cloth reaches up under the clock
  interactiveWidget: "resizes-content", // so the keyboard doesn't cover a sheet's button
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={rubik.variable}>
      <body className="min-h-dvh antialiased">
        <Providers>{children}</Providers>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
