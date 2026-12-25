import type { Metadata } from "next";
import { Geist } from "next/font/google";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import "./globals.css";

const geist = Geist({ subsets: ["latin"], variable: "--font-sans" });

export const metadata: Metadata = {
  title: "Docish",
  description: "A small collaborative document editor",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // The theme script changes <html> before React hydrates, hence the suppression.
    <html lang="en" className={`h-full antialiased ${geist.variable}`} suppressHydrationWarning>
      <body className="flex min-h-full flex-col">
        <ThemeProvider>
          <TooltipProvider>{children}</TooltipProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
