import type { Metadata, Viewport } from "next"
import { Jersey_15, Rubik } from "next/font/google"
import "./globals.css"

const sans = Rubik({ variable: "--font-body", subsets: ["latin"] })
const display = Jersey_15({ variable: "--font-display", weight: "400", subsets: ["latin"] })

export const metadata: Metadata = {
  title: "Family Games Night",
  description: "Party games for everyone in the room",
}
export const viewport: Viewport = { themeColor: "#0d2a1b", viewportFit: "cover" }

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} antialiased`}>
      <body>{children}</body>
    </html>
  )
}
