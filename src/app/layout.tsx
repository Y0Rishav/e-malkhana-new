import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "e-MALKHANA | Digital Evidence & Property Management System",
    template: "%s | e-MALKHANA Ramgarh Police",
  },
  description:
    "e-MALKHANA — Digital Evidence & Property Management System. An Initiative of Ramgarh Police, Jharkhand.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col bg-[var(--gov-bg)] text-[var(--gov-ink)]">
        <a href="#main-content" className="skip-link visually-hidden no-print">
          Skip to main content
        </a>
        {children}
      </body>
    </html>
  );
}
