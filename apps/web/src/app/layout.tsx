import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "MILAAP · Winter Shaadi Seating Solver",
  description:
    "400 guests. Complex constraints. Zero guesswork. Hybrid 3D venue & OR-Tools CP-SAT seating optimisation.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="font-sans antialiased bg-midnight text-ivory selection:bg-champagne/30 selection:text-ivory">
        {children}
      </body>
    </html>
  );
}
