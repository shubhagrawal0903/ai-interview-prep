import type { Metadata } from "next";
// Clerk से ज़रूरी Provider import करें
import { ClerkProvider } from "@clerk/nextjs";
import { Instrument_Sans } from "next/font/google";
import { SiteHeader } from "@/components/SiteHeader";
import "./globals.css";

const instrumentSans = Instrument_Sans({
  variable: "--font-instrument",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  // मैंने आपका original metadata रखा है
  title: "AI Interview Prep - Master Your Interview Skills",
  description: "Generate AI-powered interview questions and get instant feedback on your answers. Practice makes perfect!",
};

// Clerk needs plain color values here, so these repeat the theme in globals.css
const clerkAppearance = {
  variables: {
    colorPrimary: "#ecebe6",
    colorPrimaryForeground: "#121211",
    colorBackground: "#1b1b19",
    colorForeground: "#ecebe6",
    colorMutedForeground: "#a09f97",
    colorInput: "#121211",
    colorInputForeground: "#ecebe6",
    colorNeutral: "#ecebe6",
    colorDanger: "#dba18c",
    borderRadius: "0.5rem",
    fontFamily: "inherit",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // पूरे application को ClerkProvider से wrap करें
    <ClerkProvider appearance={clerkAppearance}>
      <html lang="en" className={instrumentSans.variable}>
        <body className="font-sans antialiased">
          <SiteHeader />
          {/* Children (Main content) header के नीचे आएगा */}
          {children}
        </body>
      </html>
    </ClerkProvider>
  );
}
