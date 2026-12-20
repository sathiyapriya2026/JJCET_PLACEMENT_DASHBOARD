import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "JJCET Placement Dashboard",
  description: "Placement cell management for JJCET",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
