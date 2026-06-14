import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PokerNight",
  description:
    "Run your home poker night: settle up in seconds and keep the lifetime bragging rights.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
