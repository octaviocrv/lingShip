export type MaterialKind = "arquivo" | "leitura" | "link";
export const studentMaterials: { id: string; title: string; description: string; kind: MaterialKind; format: string; source: string; category: string; addedAt: string }[] = [];
export type ExerciseStatus = "para-fazer" | "enviado" | "concluido";
export const studentExercises: { id: string; title: string; instruction: string; type: string; source: string; status: ExerciseStatus; month: string; due: string; assignedAt: string; delivery: string }[] = [];
export type StudentExercise = (typeof studentExercises)[number];
export function getStudentExercise(id: string): StudentExercise | undefined { return studentExercises.find((exercise) => exercise.id === id); }
