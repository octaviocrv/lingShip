/** O painel começa sem registros. */
export const teacher = { name: "Vanessa Mendes", firstName: "Vanessa", role: "Professora · administradora", photo: "/images/platform/vanessa-avatar.webp" };

export type StudentRow = {
  name: string; initials: string; email: string;
  plan: "Assinatura" | "Avulso" | "Mentoria" | "Sem plano";
  courses: number; productions: number; lastSeen: string; status: "ativo" | "inativo";
};
export const students: StudentRow[] = [];
