// Quem recebe o quê. Sem acesso a rede ou banco, para poder testar.
export type Tarefa = { id: string; titulo: string; quem: string; prazo: string | null; feita: boolean };
export const ANTES = 3; // dias de antecedência do primeiro aviso; o app usa o mesmo número no ícone

export const hojeSP = (d = new Date()) => d.toLocaleDateString("en-CA", { timeZone: "America/Sao_Paulo" });
export const dias = (prazo: string, hoje: string) => Math.round((Date.parse(prazo) - Date.parse(hoje)) / 864e5);
export const etapa = (d: number) => d < 0 ? "passou" : d === 0 ? "hoje" : d === 1 ? "vespera" : "antes";
const quando = (d: number) => d < 0 ? "Prazo vencido" : d === 0 ? "Vence hoje" : d === 1 ? "Vence amanhã" : `Vence em ${d} dias`;

/* tarefas da pessoa que contam no número do ícone */
export const daPessoa = (l: Tarefa[], papel: string, hoje: string) =>
  l.filter((t) => !t.feita && t.prazo && dias(t.prazo, hoje) <= ANTES && (t.quem === "Os dois" || t.quem === papel))
    .sort((a, b) => a.prazo!.localeCompare(b.prazo!));
export const chave = (t: Tarefa, hoje: string) => `${t.id}|${t.prazo}|${etapa(dias(t.prazo!, hoje))}`;

export function mensagem(l: Tarefa[], hoje: string) {
  if (l.length === 1) return { titulo: quando(dias(l[0].prazo!, hoje)), corpo: l[0].titulo };
  const linhas = l.slice(0, 4).map((t) => `${quando(dias(t.prazo!, hoje))}: ${t.titulo}`);
  if (l.length > 4) linhas.push(`E mais ${l.length - 4}`);
  return { titulo: `${l.length} tarefas com prazo`, corpo: linhas.join("\n") };
}
