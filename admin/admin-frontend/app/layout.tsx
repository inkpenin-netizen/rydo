import type { Metadata } from "next";
import "./globals.css";
import './demo.css';
import './admin.css';
import { Providers } from "../providers/query";
export const metadata: Metadata = {
  title: "Pickus Admin",
  description: "Pickus operations administration",
};
export default function Layout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
