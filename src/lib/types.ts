export type Role = "ceo" | "gestao" | "social" | "designer" | "videomaker" | "editor" | "cliente";
export type ContractStatus = "onboarding" | "ativo" | "pausado" | "encerrado";
export type DemandStatus = "aberta" | "andamento" | "revisao" | "aprovacao" | "correcao" | "concluida";
export type DemandPriority = "baixa" | "media" | "alta" | "urgente";
export type DemandType = "card" | "carrossel" | "video" | "stories" | "gravacao" | "planejamento" | "roteiro" | "outro";
export type StageStatus = "aguardando" | "andamento" | "concluida" | "ajustes";
export type CorrectionStatus = "pendente" | "andamento" | "resolvida";
export type ApprovalStatus = "nao_enviado" | "pendente" | "aprovado" | "ajustes";
export type GoalMetric = "entregas" | "no_prazo" | "producoes" | "manual";

export interface Agency { id: string; name: string; stage_days: number[]; holidays: string[] }
export interface Profile {
  id: string; agency_id: string; full_name: string; email: string; role: Role;
  client_id: string | null; active: boolean; created_at: string;
}
export interface Strategy {
  positioning?: string; audience?: string; persona?: string; tone?: string; differentials?: string;
  competitors?: string; business_goals?: string; communication_goals?: string; pillars?: string;
  content_strategy?: string; creative_refs?: string;
}
export interface Client {
  id: string; agency_id: string; company_name: string; contact_name: string | null;
  phone: string | null; whatsapp: string | null; email: string | null; instagram: string | null;
  facebook: string | null; tiktok: string | null; website: string | null; address: string | null;
  segment: string | null; contract_start: string | null; contract_status: ContractStatus;
  services: string[]; monthly_cards: number; monthly_videos: number; monthly_stories: number;
  monthly_recordings: number; social_media_id: string | null; strategy: Strategy;
  created_at: string; updated_at: string;
}
export interface ClientPrivate { client_id: string; monthly_fee: number | null; internal_notes: string | null }
export interface Production {
  id: string; agency_id: string; client_id: string; month: string; current_stage: number;
  social_id: string | null; designer_id: string | null; videomaker_id: string | null; editor_id: string | null;
  approval_status: ApprovalStatus; approval_comment: string | null; approved_at: string | null;
  created_at: string;
}
export interface Stage {
  id: string; production_id: string; stage: number; status: StageStatus;
  started_on: string | null; due_on: string | null; completed_on: string | null;
  checklist: Record<string, boolean>; notes: string;
}
export interface Demand {
  id: string; agency_id: string; client_id: string; production_id: string | null; title: string;
  description: string | null; type: DemandType; priority: DemandPriority; status: DemandStatus;
  assignee_id: string | null; due_date: string | null; completed_on: string | null;
  created_by: string | null; created_at: string;
}
export interface Correction {
  id: string; client_id: string; demand_id: string | null; production_id: string | null;
  description: string; origin: "interna" | "cliente"; status: CorrectionStatus;
  assignee_id: string | null; requested_by: string | null; due_date: string | null;
  resolved_at: string | null; created_at: string;
}
export interface ClientFile {
  id: string; client_id: string; folder: string; name: string; storage_path: string;
  mime: string | null; size: number | null; production_id: string | null; stage: number | null;
  demand_id: string | null; uploaded_by: string | null; created_at: string;
}
export interface Goal {
  id: string; title: string; scope: "agencia" | "colaborador"; profile_id: string | null;
  metric: GoalMetric; target: number; current_value: number; period: string;
}
export interface CalEvent {
  id: string; title: string; date: string; time: string | null; type: string;
  client_id: string | null; owner_id: string | null; notes: string | null;
}
export interface Activity {
  id: number; client_id: string | null; actor_id: string | null; action: string;
  details: string | null; entity: string | null; entity_id: string | null; created_at: string;
}

export const ROLE_LABEL: Record<Role, string> = {
  ceo: "CEO", gestao: "Gestão", social: "Social Media", designer: "Designer",
  videomaker: "Videomaker", editor: "Editor de vídeo", cliente: "Cliente",
};
export const CONTRACT_LABEL: Record<ContractStatus, string> = {
  onboarding: "Onboarding", ativo: "Ativo", pausado: "Pausado", encerrado: "Encerrado",
};
export const DEMAND_STATUS_LABEL: Record<DemandStatus, string> = {
  aberta: "Aberta", andamento: "Em andamento", revisao: "Em revisão",
  aprovacao: "Aguardando aprovação", correcao: "Em correção", concluida: "Concluída",
};
export const PRIORITY_LABEL: Record<DemandPriority, string> = { baixa: "Baixa", media: "Média", alta: "Alta", urgente: "Urgente" };
export const TYPE_LABEL: Record<DemandType, string> = {
  card: "Card", carrossel: "Carrossel", video: "Vídeo", stories: "Stories", gravacao: "Gravação",
  planejamento: "Planejamento", roteiro: "Roteiro", outro: "Outro",
};
export const CORRECTION_STATUS_LABEL: Record<CorrectionStatus, string> = { pendente: "Pendente", andamento: "Em andamento", resolvida: "Resolvida" };
export const METRIC_LABEL: Record<GoalMetric, string> = {
  entregas: "Entregas concluídas", no_prazo: "% de entregas no prazo", producoes: "Produções mensais aprovadas", manual: "Valor informado manualmente",
};
export const SERVICES = ["Social media", "Branding", "Design gráfico", "Produção de vídeo", "Edição de vídeo", "Tráfego pago", "Fotografia", "Site", "Consultoria"];
export const FOLDERS = ["Logotipo", "Manual da marca", "Identidade visual", "Fotos", "Vídeos", "Referências", "Materiais institucionais", "Fotos de produtos", "Entregas", "Arquivos diversos"];
export const EVENT_TYPES = ["Gravação", "Reunião", "Entrega", "Publicação", "Outro"];

export const STRATEGY_FIELDS: [keyof Strategy, string][] = [
  ["positioning", "Posicionamento da marca"], ["audience", "Público-alvo"], ["persona", "Persona"],
  ["tone", "Tom de voz"], ["differentials", "Diferenciais competitivos"], ["competitors", "Concorrentes"],
  ["business_goals", "Objetivos comerciais"], ["communication_goals", "Objetivos de comunicação"],
  ["pillars", "Pilares editoriais"], ["content_strategy", "Estratégia de conteúdo"], ["creative_refs", "Referências criativas"],
];

export interface StageDef { n: number; name: string; owners: string; roles: Role[]; items: string[] }
export const STAGES: StageDef[] = [
  { n: 1, name: "Planejamento estratégico", owners: "Social Media", roles: ["social"], items: [
    "Análise do perfil", "Análise de posicionamento", "Planejamento estratégico", "Calendário editorial",
    "Definição de pautas", "Desenvolvimento de roteiros", "Criação de legendas", "Briefing para designer", "Briefing para videomaker"] },
  { n: 2, name: "Produção de cards e gravações", owners: "Designer e Videomaker", roles: ["designer", "videomaker"], items: [
    "Receber briefing", "Criar cards", "Desenvolver peças gráficas", "Criar carrosséis",
    "Organizar gravações", "Realizar gravações", "Anexar materiais", "Atualizar o status da produção"] },
  { n: 3, name: "Edição de vídeos", owners: "Editor de vídeo", roles: ["editor"], items: [
    "Receber vídeos brutos", "Visualizar os roteiros", "Editar os vídeos", "Inserir legendas",
    "Tratamento de áudio e imagem", "Finalizar os vídeos", "Anexar os arquivos finais"] },
  { n: 4, name: "Revisão e entrega", owners: "Social Media", roles: ["social"], items: [
    "Revisar materiais", "Conferir identidade visual", "Conferir legendas", "Conferir vídeos",
    "Solicitar correções quando necessário", "Encaminhar para aprovação"] },
  { n: 5, name: "Aprovação do cliente", owners: "Cliente", roles: ["cliente"], items: [] },
];
export const STAGE_DONE_LABEL = "Pronto para publicação";

export const isManager = (r?: Role | null) => r === "ceo" || r === "gestao";
export const isStaff = (r?: Role | null) => !!r && r !== "cliente";
