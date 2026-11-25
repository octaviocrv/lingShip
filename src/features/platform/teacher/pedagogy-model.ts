/** Campos compartilhados pelo formulário e pela validação no servidor. */
export type PedagogyKind = 'session' | 'production' | 'note' | 'reference' | 'milestone' | 'photo';
export type PedagogyField = { key: string; label: string; type?: 'date' | 'text' | 'textarea' | 'session' | 'production' | 'reference' | 'photo' | 'kind'; required?: boolean };
export const pedagogyFields: Record<PedagogyKind, PedagogyField[]> = {
  session: [{key:'held_on',label:'Data',type:'date',required:true},{key:'title',label:'Título (opcional)'},{key:'summary',label:'Registro do encontro (opcional)',type:'textarea'}],
  production: [{key:'title',label:'Título (opcional)'},{key:'kind',label:'Tipo',type:'kind',required:true},{key:'content',label:'Transcrição / texto',type:'textarea',required:true},{key:'occurred_on',label:'Data (opcional)',type:'date'},{key:'session_id',label:'Encontro',type:'session'},{key:'revision_of',label:'Original corrigido (somente para correção)',type:'production'},{key:'revision_note',label:'Nome da versão / comentário da correção'},{key:'reference_id',label:'Leitura ou vídeo relacionado',type:'reference'},{key:'tags',label:'Temas separados por vírgula'}],
  note: [{key:'topic',label:'Assunto',required:true},{key:'body',label:'Observação privada',type:'textarea',required:true}],
  reference: [{key:'kind',label:'Tipo',type:'kind',required:true},{key:'title',label:'Título',required:true},{key:'creator',label:'Autor / canal (opcional)'},{key:'note',label:'Contexto (opcional)',type:'textarea'}],
  milestone: [{key:'occurred_on',label:'Data',type:'date',required:true},{key:'title',label:'Título',required:true},{key:'body',label:'O que mudou',type:'textarea'},{key:'quote',label:'Trecho do aluno (opcional)',type:'textarea'},{key:'production_id',label:'Produção relacionada',type:'production'},{key:'media_id',label:'Foto relacionada',type:'photo'}],
  photo: [{key:'caption',label:'Legenda (opcional)'},{key:'session_id',label:'Encontro',type:'session'},{key:'production_id',label:'Produção relacionada',type:'production'},{key:'reference_id',label:'Referência relacionada',type:'reference'}],
};
export type PedagogyRow = { id: string; [key: string]: string | number | string[] | null };
export type PedagogyData = Record<PedagogyKind, PedagogyRow[]> & { history: PedagogyRow[] };
export const pedagogyLabel: Record<PedagogyKind, string> = {session:'Encontro',production:'Produção',note:'Observação privada',reference:'Referência',milestone:'Marco de evolução',photo:'Foto'};

/** Cadastro do aluno, editável pela professora na ficha. */
export type StudentProfile = {
  fullName: string;
  displayName: string;
  email: string | null;
  phone: string | null;
  isMinor: boolean;
  status: 'active' | 'paused' | 'ended';
  startedOn: string | null;
  occupation: string | null;
  /** já criou a conta (o e-mail de acesso não muda por aqui) */
  hasAccount: boolean;
};
