import { Suspense } from "react";
import HomeView from "@/features/home/components/HomeView";

export default function Home() {
  return (
    <Suspense>
      <HomeView />
    </Suspense>
  );
}
