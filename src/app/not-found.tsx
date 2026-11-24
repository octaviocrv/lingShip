import Link from "next/link";
import { Compass } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { EmptyState } from "@/components/feedback";
import { messages } from "@/config/messages";
import { routes } from "@/config/routes";

export default function NotFound() {
  return (
    <main className="grid min-h-svh place-items-center bg-snow px-4 py-10">
      <div className="w-full max-w-lg">
        <Link href={routes.home} aria-label="Lingship, voltar ao início" className="mb-6 flex justify-center rounded-xl">
          <Logo />
        </Link>
        <EmptyState
          icon={Compass}
          title={messages.error.notFound.title}
          description={messages.error.notFound.description}
          action={
            <Link
              href={routes.home}
              className="inline-flex h-11 items-center justify-center rounded-full bg-orange px-5 text-[0.86rem] font-semibold text-midnight shadow-[0_8px_20px_-8px_rgb(249_115_22/0.6)] transition hover:bg-orange-hover"
            >
              Voltar ao início
            </Link>
          }
        />
      </div>
    </main>
  );
}
