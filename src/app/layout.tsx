import type { Metadata } from "next";
import {
  Abril_Fatface,
  JetBrains_Mono,
  Plus_Jakarta_Sans,
  Space_Grotesk,
} from "next/font/google";
import "./globals.css";

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-sans",
  display: "swap",
});

const spaceGrotesk = Space_Grotesk({
  subsets: ["latin"],
  variable: "--font-display",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-mono",
  display: "swap",
});

const abrilFatface = Abril_Fatface({
  weight: "400",
  subsets: ["latin"],
  variable: "--font-brand",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Parkin — ¿Se arma el parkin? Ya quedó.",
  description:
    "Sistema multi-agente (Encuestador, Planificador ponderado, Reservador y Cobrador) que coordina salidas grupales de punta a punta.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${plusJakarta.variable} ${spaceGrotesk.variable} ${jetbrainsMono.variable} ${abrilFatface.variable}`}
    >
      <body className="min-h-screen bg-[#F8F6F0] text-[#111318] antialiased selection:bg-[#FCE895] selection:text-[#111318]">
        {children}
      </body>
    </html>
  );
}
