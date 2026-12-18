export type Announcement = { id: string; kind: "calendario" | "ferias" | "plataforma" | "pessoal"; audience: string; title: string; text: string; date: string };
export const announcements: Announcement[] = [];
