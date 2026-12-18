import type { Role } from "@/lib/types";

export type NavKey = "dashboard" | "clientes" | "demandas" | "producao" | "correcoes" | "equipe" | "metas" | "calendario" | "relatorios" | "portal" | "configuracoes";
export const NAV: { key: NavKey; label: string; roles: Role[] }[] = [
  { key: "dashboard", label: "Dashboard", roles: ["ceo", "gestao", "social", "designer", "videomaker", "editor"] },
  { key: "clientes", label: "Clientes", roles: ["ceo", "gestao", "social", "designer", "videomaker", "editor"] },
  { key: "demandas", label: "Demandas", roles: ["ceo", "gestao", "social", "designer", "videomaker", "editor"] },
  { key: "producao", label: "Produção de conteúdo", roles: ["ceo", "gestao", "social", "designer", "videomaker", "editor"] },
  { key: "correcoes", label: "Correções", roles: ["ceo", "gestao", "social", "designer", "videomaker", "editor"] },
  { key: "equipe", label: "Equipe", roles: ["ceo", "gestao", "social"] },
  { key: "metas", label: "Metas e desempenho", roles: ["ceo", "gestao", "social", "designer", "videomaker", "editor"] },
  { key: "calendario", label: "Calendário", roles: ["ceo", "gestao", "social", "designer", "videomaker", "editor", "cliente"] },
  { key: "relatorios", label: "Relatórios", roles: ["ceo", "gestao", "social"] },
  { key: "portal", label: "Portal do cliente", roles: ["ceo", "gestao", "social", "cliente"] },
  { key: "configuracoes", label: "Configurações", roles: ["ceo", "gestao", "social", "designer", "videomaker", "editor", "cliente"] },
];
export const navFor = (r: Role) => NAV.filter((n) => n.roles.includes(r));
export const rolesFor = (k: NavKey) => NAV.find((n) => n.key === k)!.roles;
