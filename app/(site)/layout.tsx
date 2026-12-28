/* Public website layout: header, footer and site-wide JSON-LD.
 * axto.dev carries no AdSense until the owner gives a new code (owner, 7 Dec 2026; scripts/check-adsense.mjs). */
import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";
import { JsonLd } from "@/components/JsonLd";
import { orgJsonLd, websiteJsonLd } from "@/lib/seo";
import ChatWidget from "@/components/support/ChatWidget";
import { I18nProvider } from "@/lib/i18n";
import { InstallBar } from "@/components/pwa/Pwa";
import RefCapture from "@/components/site/RefCapture";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      {/* Owner, 20 Oct 2026: the phone-app install bar sits at the very top; gone once AXTO is installed. */}
      <InstallBar />
      <JsonLd data={[orgJsonLd(), websiteJsonLd()]} />
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
      <ChatWidget />
      <RefCapture />
    </I18nProvider>
  );
}
