"use client";

import { useContext, useEffect, useState } from "react";
import { Users } from "lucide-react";
import type { ContentItem } from "@/domain/types";
import { Btn, Card, CardHeader } from "../components/ui";
import { Toast, useAction } from "../courses/use-action";
import { setContentAudienceAction } from "./actions";
import { AudiencePicker, type AudienceValue, type PickableStudent } from "./audience-picker";
import { AudienceEditContext } from "./content-edit-dialog";

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id) => b.includes(id));

/** "Para quem": a professora escolhe todos os alunos ou alguns, e a mudança vale na hora ao salvar. */
export function AudienceCard({ item, students }: { item: ContentItem; students: PickableStudent[] }) {
  const { run, pending, result, setResult } = useAction();
  const { setDirty } = useContext(AudienceEditContext);
  const [value, setValue] = useState<AudienceValue>({ audience: item.audience, ids: item.recipientIds });

  const dirty = value.audience !== item.audience || (value.audience === "selected" && !sameIds(value.ids, item.recipientIds));
  const empty = value.audience === "selected" && value.ids.length === 0;
  const published = item.status === "published";
  const removing = published && item.audience === "selected" && item.recipientIds.some((id) => value.audience === "selected" && !value.ids.includes(id));
  useEffect(() => setDirty(dirty), [dirty, setDirty]);

  return (
    <Card>
      <CardHeader
        title="Para quem"
        icon={Users}
        description={published ? "Mudar aqui vale na hora: quem sair deixa de ver este conteúdo." : undefined}
      />
      <AudiencePicker students={students} value={value} onChange={setValue} hideLegend />
      {removing && (
        <p role="note" className="mt-3 text-[0.8rem] leading-snug text-[#5a5370]">
          Quem for retirado deixa de ver e de entregar. O que já enviou continua guardado e visível para você.
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Btn
          loading={pending}
          disabled={!dirty || empty}
          onClick={() => run(() => setContentAudienceAction(item.type, item.id, value.audience, value.ids))}
        >
          {pending ? "Salvando" : "Salvar destinatários"}
        </Btn>
        {empty && <span className="text-[0.78rem] text-muted">Marque ao menos um aluno.</span>}
      </div>
      <Toast result={result} onClose={() => setResult(null)} />
    </Card>
  );
}
