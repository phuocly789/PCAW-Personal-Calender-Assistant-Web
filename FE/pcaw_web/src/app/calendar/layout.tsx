import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Quản lý lịch",
};

export default function CalendarLayout({ children }: LayoutProps<"/calendar">) {
  return children;
}
