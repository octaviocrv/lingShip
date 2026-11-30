"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { siteConfig } from "@/config/site";

export function WhatsAppFloat() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const reveal = () => window.requestAnimationFrame(() => setVisible(true));
    const intro = document.querySelector(".splash-overlay");

    if (!intro) {
      reveal();
      return;
    }

    const observer = new MutationObserver(() => {
      if (!document.querySelector(".splash-overlay")) {
        observer.disconnect();
        reveal();
      }
    });

    observer.observe(document.body, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, []);

  if (!visible) return null;

  return (
    <div className="whatsapp-float-enter fixed bottom-[calc(6rem+env(safe-area-inset-bottom))] right-3 z-40 sm:right-4 lg:bottom-6 lg:right-6">
      <div className="animate-float motion-reduce:animate-none">
        <a
          href={siteConfig.whatsappUrl}
          target="_blank"
          rel="noreferrer"
          aria-label={`Falar com a Vanessa pelo WhatsApp ${siteConfig.whatsappDisplay}`}
          className="group relative flex items-center gap-3 rounded-[1.25rem] bg-[#fbfaf8] py-2 pl-4 pr-2 shadow-[0_14px_40px_rgb(20_30_25/0.24)] ring-1 ring-black/5 transition-[transform,box-shadow] duration-300 ease-[cubic-bezier(.22,1,.36,1)] hover:-translate-y-1 hover:scale-[1.025] hover:shadow-[0_20px_48px_rgb(20_30_25/0.32)] active:translate-y-0 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#25d366] motion-reduce:transform-none motion-reduce:transition-none"
        >
        <span
          aria-hidden
          role="tooltip"
          className="pointer-events-none absolute -top-12 right-1 hidden translate-y-2 rounded-xl bg-midnight px-3.5 py-2 text-[0.76rem] font-semibold text-white opacity-0 shadow-lg transition-[opacity,transform] duration-200 after:absolute after:right-5 after:top-full after:border-x-[6px] after:border-t-[6px] after:border-x-transparent after:border-t-midnight group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 motion-reduce:transition-none lg:block"
        >
          Vamos conversar?
        </span>

        <span className="min-w-0 leading-tight">
          <strong className="block text-[0.9rem] font-semibold text-ink">Vamos conversar?</strong>
          <span className="mt-1 block whitespace-nowrap text-[0.76rem] text-muted">Fale conosco pelo WhatsApp</span>
        </span>

        <span className="whatsapp-icon-pulse grid size-12 shrink-0 place-items-center rounded-full sm:size-14">
          {/* Ícone raster PNG fornecido pelo cliente, sem SVG. */}
          <Image
            src="/images/site/whatsapp.png"
            alt=""
            width={56}
            height={56}
            className="size-12 transition-transform duration-300 ease-[cubic-bezier(.22,1,.36,1)] group-hover:rotate-[7deg] group-hover:scale-105 group-active:-rotate-3 group-active:scale-95 motion-reduce:transform-none motion-reduce:transition-none sm:size-14"
          />
        </span>
        </a>
      </div>
    </div>
  );
}
