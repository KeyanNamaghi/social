import type { Metadata, Viewport } from "next"
import { Geist, Grandstander } from "next/font/google"
import "./globals.css"

const sans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] })
const display = Grandstander({ variable: "--font-display", subsets: ["latin"] })

export const metadata: Metadata = {
  title: "Family Games Night",
  description: "Party games for everyone in the room",
}
export const viewport: Viewport = { themeColor: "#0c2b20", viewportFit: "cover" }

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable} antialiased`}>
      <body>{children}</body>
    </html>
  )
}
