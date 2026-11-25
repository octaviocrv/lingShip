"use client";

import type { ReactNode } from "react";

import { studentStatusLabel, type StudentStatus } from "@/domain/types";
import { Btn, Card, CardHeader } from "../components/ui";
import { inputClass } from "../courses/new-course-form";
import { Toast, useAction } from "../courses/use-action";
import { updateStudentAction } from "./actions";
import type { StudentProfile } from "./pedagogy-model";

/** "Dados do cadastro" na ficha do aluno: a professora corrige nome, contato e status. */
export function StudentProfileForm({ studentId, profile }: { studentId: string; profile: StudentProfile }) {
  const { run, pending, result, setResult } = useAction();
  const id = (name: string) => `cadastro-${studentId}-${name}`;
  return (
    <Card>
      <CardHeader title="Dados do cadastro" description="Nome, contato e situação do aluno. Pausar ou encerrar não apaga nada: só tira o aluno da agenda e das contagens de ativos." />
      <form
        className="grid gap-4 sm:grid-cols-2"
        onSubmit={(e) => {
          e.preventDefault();
          const f = new FormData(e.currentTarget);
          const value = (k: string) => String(f.get(k) ?? "");
          run(() =>
            updateStudentAction(studentId, {
              fullName: value("fullName"),
              displayName: value("displayName"),
              email: value("email"),
              phone: value("phone"),
              occupation: value("occupation"),
              startedOn: value("startedOn"),
              status: value("status") as StudentStatus,
              isMinor: f.get("isMinor") === "on",
            }),
          );
        }}
      >
        <Labeled id={id("nome")} label="Nome completo">
          <input id={id("nome")} name="fullName" required maxLength={120} defaultValue={profile.fullName} className={inputClass} />
        </Labeled>
        <Labeled id={id("chamado")} label="Como é chamado">
          <input id={id("chamado")} name="displayName" required maxLength={60} defaultValue={profile.displayName} className={inputClass} />
        </Labeled>
        <Labeled id={id("email")} label="E-mail" hint={profile.hasAccount ? "O aluno já tem conta: o e-mail de acesso dele não muda por aqui." : "Usado para enviar o convite de acesso."}>
          <input id={id("email")} name="email" type="email" maxLength={254} defaultValue={profile.email ?? ""} className={inputClass} />
        </Labeled>
        <Labeled id={id("tel")} label="WhatsApp">
          <input id={id("tel")} name="phone" maxLength={40} defaultValue={profile.phone ?? ""} className={inputClass} />
        </Labeled>
        <Labeled id={id("area")} label="Área de atuação">
          <input id={id("area")} name="occupation" maxLength={200} defaultValue={profile.occupation ?? ""} className={inputClass} />
        </Labeled>
        <Labeled id={id("inicio")} label="Início na LingShip">
          <input id={id("inicio")} name="startedOn" type="date" defaultValue={profile.startedOn ?? ""} className={inputClass} />
        </Labeled>
        <Labeled id={id("status")} label="Situação">
          <select id={id("status")} name="status" defaultValue={profile.status} className={inputClass}>
            {(Object.entries(studentStatusLabel) as [StudentStatus, string][]).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
        </Labeled>
        <label className="flex items-center gap-2.5 self-end pb-3 text-sm text-ink">
          <input type="checkbox" name="isMinor" defaultChecked={profile.isMinor} className="size-4 accent-purple" />
          Menor de idade (o convite exige consentimento do responsável)
        </label>
        <div className="sm:col-span-2">
          <Btn type="submit" size="sm" loading={pending}>Salvar cadastro</Btn>
        </div>
      </form>
      <Toast result={result} onClose={() => setResult(null)} />
    </Card>
  );
}

function Labeled({ id, label, hint, children }: { id: string; label: string; hint?: string; children: ReactNode }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm text-ink">{label}</label>
      {children}
      {hint && <p className="mt-1 text-[0.74rem] text-muted">{hint}</p>}
    </div>
  );
}
