import { Suspense } from "react";
import HomeView from "@/features/home/components/HomeView";

const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: "PCAW",
  alternateName: "Personal Calendar Assistant Web",
  url: "https://pcaw.lmp.id.vn",
  description:
    "Trợ lý quản lý lịch cá nhân qua Discord — tạo và đồng bộ lịch tự động với Google Calendar, Google Sheet và iPhone.",
  applicationCategory: "ProductivityApplication",
  operatingSystem: "Web",
  offers: {
    "@type": "Offer",
    price: "0",
    priceCurrency: "VND",
  },
  inLanguage: "vi-VN",
};

export default function Home() {
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <Suspense>
        <HomeView />
      </Suspense>
    </>
  );
}
