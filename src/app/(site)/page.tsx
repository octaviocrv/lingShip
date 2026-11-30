import { IntroSplash } from "@/features/marketing/components/effects/intro-splash";
import { RevealObserver } from "@/components/effects/reveal-observer";
import { SoundSystem } from "@/features/marketing/components/effects/sound-system";
import { MobileDock } from "@/features/marketing/components/layout/mobile-dock";
import { SiteFooter } from "@/features/marketing/components/layout/site-footer";
import { SiteHeader } from "@/features/marketing/components/layout/site-header";
import { WhatsAppFloat } from "@/features/marketing/components/layout/whatsapp-float";
import { Comunidade } from "@/features/marketing/components/sections/comunidade";
import { Contato } from "@/features/marketing/components/sections/contato";
import { Praticas } from "@/features/marketing/components/sections/desafios";
import { Faq } from "@/features/marketing/components/sections/faq";
import { Filosofia } from "@/features/marketing/components/sections/filosofia";
import { Hero } from "@/features/marketing/components/sections/hero";
import { Metricas } from "@/features/marketing/components/sections/metricas";
import { MateriaisGratuitos } from "@/features/marketing/components/sections/materiais-gratuitos";
import { Metodo } from "@/features/marketing/components/sections/metodo";
// MVP futuro: reativar a seção comercial quando planos e pacotes estiverem definidos.
// import { Planos } from "@/features/marketing/components/sections/planos";

/**
 * Ordem das seções = ordem de rolagem do protótipo da Vanessa (SITE123):
 * hero, métricas, materiais gratuitos, método, filosofia e formação, práticas,
 * comunidade e depoimentos, perguntas frequentes, contato e rodapé.
 */
export default function Home() {
  return (
    <>
      <IntroSplash />
      <SiteHeader />
      <main>
        <Hero />
        <Metricas />
        <MateriaisGratuitos />
        <Metodo />
        <Filosofia />
        <Praticas />
        <Comunidade />
        {/* MVP futuro: reativar quando planos e pacotes estiverem definidos. */}
        {/* <Planos /> */}
        <Faq />
        <Contato />
      </main>
      <SiteFooter />
      <WhatsAppFloat />
      <MobileDock />
      <SoundSystem />
      <RevealObserver />
    </>
  );
}
