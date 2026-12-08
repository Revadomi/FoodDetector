import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Food Detector",
  description: "Recognize a dish and estimate its calories.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
