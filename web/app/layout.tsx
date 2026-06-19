import type { Metadata, Viewport } from "next";
import "./globals.css";
import { Providers } from "./providers";
import { ServiceWorkerRegister } from "./sw-register";

export const metadata: Metadata = {
  title: "PokerNight",
  description:
    "Run your home poker night: settle up in seconds and keep the lifetime bragging rights.",
  applicationName: "PokerNight",
  appleWebApp: { capable: true, statusBarStyle: "black-translucent", title: "PokerNight" },
  icons: { apple: "/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        <Providers>{children}</Providers>
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
