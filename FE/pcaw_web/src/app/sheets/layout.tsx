import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Google Sheet",
};

export default function SheetsLayout({ children }: LayoutProps<"/sheets">) {
  return children;
}
