import type { Metadata } from "next";
import { CountStep } from "@/components/count-step";
import { CHAPTERS } from "@/components/landing/chapters";
import { NameYourShop } from "@/components/landing/name-your-shop";
import { Between, LandingBar, LandingFooter, Opening, OpenUp, Questions, Shelf } from "@/components/landing/sections";
import { StoryStage } from "@/components/landing/story-stage";
import { LOGO_PREVIEW } from "@/lib/logo";

const title = "Katalog: your phone is now a shop";
const description = "Stop sending pictures one by one. Send your shop.";

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: "/" },
  openGraph: { title, description, siteName: "Katalog", url: "/", images: [LOGO_PREVIEW] },
};

/**
 * The page for vendors who do not have a shop yet. Signed-out visitors to "/"
 * are shown it there (the rewrite in next.config.ts); signed-in sellers get
 * their shop instead. GATE: IDEA-WP-22-7
 */
export default function LandingPage() {
  return (
    <div className="day">
      <CountStep step="front" />
      <LandingBar />
      <main>
        <div className="morning">
          <Opening />
          <StoryStage chapters={CHAPTERS} />
        </div>
        <div className="night">
          <NameYourShop />
          <Shelf />
          <Between />
          <Questions />
        </div>
        <div className="late">
          <OpenUp />
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
