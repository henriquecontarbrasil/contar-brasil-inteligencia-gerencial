"use client";

import { ChangeEvent, DragEvent, useMemo, useRef, useState } from "react";

type ImportItem = {
  id: number;
  competence: string;
  filename: string;
  revenue: number;
  result: number;
  status: "validated" | "consolidated" | "pending";
  version: number;
  active: boolean;
  accounts: number;
};

const initialImports: ImportItem[] = [
  { id: 6, competence: "2026-06", filename: "balancete-junho-2026.pdf", revenue: 181802.84, result: -12054.49, status: "validated", version: 1, active: true, accounts: 486 },
  { id: 5, competence: "2026-05", filename: "balancete-maio-2026.pdf", revenue: 211545.01, result: 38008.56, status: "consolidated", version: 1, active: true, accounts: 492 },
  { id: 4, competence: "2026-04", filename: "balancete-abril-2026.pdf", revenue: 187485.36, result: 4064.99, status: "consolidated", version: 1, active: true, accounts: 479 },
  { id: 3, competence: "2026-03", filename: "balancete-marco-2026.pdf", revenue: 6153.60, result: -8686.03, status: "consolidated", version: 2, active: true, accounts: 471 },
  { id: 2, competence: "2026-02", filename: "balancete-fevereiro-2026.pdf", revenue: 179762.02, result: -577.05, status: "consolidated", version: 1, active: true, accounts: 482 },
  { id: 1, competence: "2026-01", filename: "balancete-janeiro-2026.pdf", revenue: 179499.76, result: 16087.15, status: "consolidated", version: 1, active: true, accounts: 475 },
];

const modules = [
  ["cockpit", "CE", "Cockpit executivo"],
  ["imports", "IB", "Importar balancetes"],
  ["dre", "DR", "DRE estratégica"],
  ["growth", "MC", "Mecanismo de crescimento"],
  ["people", "PD", "Pessoas e departamentos"],
  ["insights", "CI", "Centro de inteligência"],
] as const;

const currency = (value: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(value);
const percent = (value: number) => `${value.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
const competenceLabel = (value: string) => {
  const [year, month] = value.split("-");
  return `${month}/${year}`;
};
const monthLabel = (value: string) => ["Jan", "Fev", "Mar", "Abr", "Mai", "Jun", "Jul", "Ago", "Set", "Out", "Nov", "Dez"][Number(value.slice(5)) - 1];

export default function Home() {
  const [view, setView] = useState<(typeof modules)[number][0]>("cockpit");
  const [imports, setImports] = useState(initialImports);
  const [selectedId, setSelectedId] = useState(6);
  const [reserveRate, setReserveRate] = useState(10);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [queuedFiles, setQueuedFiles] = useState<File[]>([]);
  const [notice, setNotice] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  const activeImports = useMemo(() => imports.filter((item) => item.active && item.status !== "pending"), [imports]);
  const selected = imports.find((item) => item.id === selectedId) ?? imports[0];
  const totals = useMemo(() => activeImports.reduce((acc, item) => ({ revenue: acc.revenue + item.revenue, result: acc.result + item.result }), { revenue: 0, result: 0 }), [activeImports]);
  const reserve = totals.revenue * reserveRate / 100;
  const available = totals.result - reserve;
  const maxRevenue = Math.max(...activeImports.map((item) => item.revenue), 1);

  function addFiles(files: File[]) {
    const pdfs = files.filter((file) => file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf"));
    setQueuedFiles((current) => [...current, ...pdfs]);
    if (pdfs.length !== files.length) setNotice("Somente arquivos PDF foram adicionados à fila.");
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    addFiles(Array.from(event.target.files ?? []));
    event.target.value = "";
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    addFiles(Array.from(event.dataTransfer.files));
  }

  function processQueue() {
    if (!queuedFiles.length) return;
    const pending = queuedFiles.map((file, index) => ({
      id: Date.now() + index,
      competence: "pendente",
      filename: file.name,
      revenue: 0,
      result: 0,
      status: "pending" as const,
      version: 1,
      active: true,
      accounts: 0,
    }));
    setImports((current) => [...pending, ...current]);
    setNotice(`${pending.length} arquivo(s) recebido(s). A extração será executada pelo serviço de processamento contábil.`);
    setQueuedFiles([]);
    setUploadOpen(false);
    setView("imports");
  }

  function selectModule(next: (typeof modules)[number][0]) {
    setView(next);
    setNotice("");
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand-lockup"><div className="brand-mark">CB</div><div><strong>Contar Brasil</strong><span>Inteligência Gerencial</span></div></div>
        <div className="nav-label">Módulos</div>
        <nav aria-label="Módulos principais">
          {modules.map(([id, badge, label], index) => (
            <button key={id} className={`nav-item ${view === id ? "active" : ""}`} onClick={() => selectModule(id)}>
              <span className="nav-badge">{badge}</span><span>{label}</span>{index > 1 && <small>F{index}</small>}
            </button>
          ))}
        </nav>
        <div className="sidebar-status"><span className="status-dot"/><div><strong>Base auditável</strong><small>6 competências homologadas</small></div></div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div><p className="eyebrow">CONTROLADORIA · JANEIRO A JUNHO DE 2026</p><h1>{view === "cockpit" ? "Cockpit executivo" : modules.find((item) => item[0] === view)?.[2]}</h1><p className="subtitle">Contar Brasil Serviços Contábeis · CNPJ 00.000.000/0001-00</p></div>
          <div className="header-actions"><div className="period-pill"><span>Período analisado</span><strong>Jan — Jun 2026</strong></div><button className="primary-button" onClick={() => setUploadOpen(true)}>+ Importar PDFs</button></div>
        </header>

        {notice && <div className="notice" role="status"><span>i</span>{notice}<button aria-label="Fechar aviso" onClick={() => setNotice("")}>×</button></div>}

        {view === "cockpit" && <>
          <section className="confidence-strip"><div><span className="confidence-icon">✓</span><div><strong>Base homologada e rastreável</strong><small>Receita pela conta [208] · resultado pelo quadro “Valores do Período” · versões anteriores preservadas</small></div></div><span>Última atualização: hoje</span></section>

          <section className="kpi-grid" aria-label="Indicadores principais">
            <article className="kpi-card"><span>Receita bruta acumulada</span><strong>{currency(totals.revenue)}</strong><small>Conta [208] · movimento do período</small></article>
            <article className="kpi-card result-accounting"><span>Resultado contábil sem reserva</span><strong>{currency(totals.result)}</strong><small>Margem {percent(totals.result / totals.revenue * 100)}</small></article>
            <article className="kpi-card result-reserve"><span>Reserva estratégica</span><strong>{currency(reserve)}</strong><label>Percentual <input aria-label="Percentual da reserva" type="number" min="0" max="100" value={reserveRate} onChange={(event) => setReserveRate(Number(event.target.value))}/><b>%</b></label></article>
            <article className={`kpi-card result-available ${available < 0 ? "negative" : ""}`}><span>Resultado após reserva</span><strong>{currency(available)}</strong><small>Margem {percent(available / totals.revenue * 100)}</small></article>
          </section>

          <section className="dashboard-grid">
            <article className="panel trend-panel">
              <div className="panel-heading"><div><span className="section-kicker">EVOLUÇÃO MENSAL</span><h2>Receita e resultado contábil</h2></div><div className="legend"><span><i className="revenue-key"/>Receita</span><span><i className="positive-key"/>Resultado positivo</span><span><i className="negative-key"/>Prejuízo</span></div></div>
              <div className="chart" aria-label="Gráfico mensal de receita e resultado">
                {[...activeImports].reverse().map((item) => {
                  const revenueHeight = Math.max(item.revenue / maxRevenue * 100, 3);
                  const resultHeight = Math.max(Math.abs(item.result) / 40000 * 100, 3);
                  return <button key={item.id} className="chart-column" onClick={() => setSelectedId(item.id)} aria-label={`${monthLabel(item.competence)}: receita ${currency(item.revenue)}, resultado ${currency(item.result)}`}>
                    <div className="bars"><span className="revenue-bar" style={{height: `${revenueHeight}%`}}/><span className={item.result >= 0 ? "result-bar positive" : "result-bar negative"} style={{height: `${resultHeight}%`}}/></div><strong>{monthLabel(item.competence)}</strong>
                  </button>;
                })}
              </div>
            </article>

            <article className="panel health-panel">
              <div className="panel-heading"><div><span className="section-kicker">CONFIABILIDADE</span><h2>Saúde da base</h2></div><span className="health-score">98%</span></div>
              <div className="health-list"><div><span className="check">✓</span><p><strong>6 competências ativas</strong><small>Janeiro a junho de 2026</small></p></div><div><span className="check">✓</span><p><strong>Conta [208] localizada</strong><small>Em todos os balancetes ativos</small></p></div><div><span className="check">✓</span><p><strong>Resultado identificado</strong><small>Lucro ou prejuízo sem aproximações</small></p></div><div><span className="history-mark">H</span><p><strong>Histórico preservado</strong><small>Março possui 2 versões auditáveis</small></p></div></div>
            </article>
          </section>

          <section className="panel imports-panel">
            <div className="panel-heading"><div><span className="section-kicker">RASTREABILIDADE</span><h2>Competências importadas</h2></div><button className="text-button" onClick={() => setView("imports")}>Ver histórico completo →</button></div>
            <div className="table-wrap"><table><thead><tr><th>Competência</th><th>Arquivo de origem</th><th>Receita bruta</th><th>Resultado contábil</th><th>Versão</th><th>Status</th></tr></thead><tbody>{imports.slice(0, 6).map((item) => <tr key={item.id} onClick={() => { setSelectedId(item.id); setView("imports"); }}><td><strong>{item.competence === "pendente" ? "A identificar" : competenceLabel(item.competence)}</strong></td><td>{item.filename}</td><td>{item.status === "pending" ? "—" : currency(item.revenue)}</td><td className={item.result < 0 ? "negative-text" : "positive-text"}>{item.status === "pending" ? "—" : currency(item.result)}</td><td>v{item.version}</td><td><span className={`status-chip ${item.status}`}>{item.status === "consolidated" ? "Consolidado" : item.status === "validated" ? "Validado" : "Na fila"}</span></td></tr>)}</tbody></table></div>
          </section>
        </>}

        {view === "imports" && <section className="import-workspace">
          <article className="panel import-list"><div className="panel-heading"><div><span className="section-kicker">FASE 1</span><h2>Importações e versões</h2></div><button className="secondary-button" onClick={() => setUploadOpen(true)}>Adicionar PDFs</button></div><div className="record-list">{imports.map((item) => <button key={item.id} className={`record ${selectedId === item.id ? "selected" : ""}`} onClick={() => setSelectedId(item.id)}><span className="file-mark">PDF</span><span><strong>{item.competence === "pendente" ? "Competência a identificar" : competenceLabel(item.competence)}</strong><small>{item.filename}</small></span><span className={`status-chip ${item.status}`}>{item.status === "consolidated" ? "Consolidado" : item.status === "validated" ? "Validado" : "Na fila"}</span></button>)}</div></article>
          <article className="panel validation-panel"><div className="panel-heading"><div><span className="section-kicker">PRÉ-VALIDAÇÃO</span><h2>Conferência da competência</h2></div>{selected && <span className={`status-chip ${selected.status}`}>v{selected.version} · {selected.active ? "ativa" : "substituída"}</span>}</div>{selected?.status === "pending" ? <div className="empty-state"><span className="loader-ring"/><h3>Arquivo aguardando processamento</h3><p>A empresa, a competência e os valores serão preenchidos após a extração do PDF.</p></div> : selected && <div className="validation-body"><div className="validation-identity"><div><span>EMPRESA</span><strong>Contar Brasil Serviços Contábeis</strong><small>CNPJ 00.000.000/0001-00</small></div><div><span>COMPETÊNCIA</span><strong>{competenceLabel(selected.competence)}</strong><small>{selected.filename}</small></div></div><div className="validation-values"><div><span>Receita bruta</span><strong>{currency(selected.revenue)}</strong><small>Conta [208] · movimento do período</small></div><div><span>Resultado contábil</span><strong className={selected.result < 0 ? "negative-text" : "positive-text"}>{currency(selected.result)}</strong><small>Valores do Período · {selected.result < 0 ? "Prejuízo" : "Lucro"}</small></div></div><div className="integrity-list"><h3>Integridade da extração</h3><p><span className="check">✓</span> Empresa e período identificados</p><p><span className="check">✓</span> Conta [208] Receita Bruta encontrada</p><p><span className="check">✓</span> Quadro “Valores do Período” encontrado</p><p><span className="check">✓</span> {selected.accounts} linhas contábeis armazenadas com origem</p></div><div className="audit-note"><span>H</span><p><strong>Substituição segura</strong><small>Uma nova importação da mesma competência cria outra versão e preserva este arquivo para auditoria.</small></p></div></div>}</article>
        </section>}

        {view !== "cockpit" && view !== "imports" && <section className="planned-view"><div className="phase-number">{modules.findIndex((item) => item[0] === view)}</div><span className="section-kicker">PRÓXIMA ETAPA DO PLANO</span><h2>{modules.find((item) => item[0] === view)?.[2]}</h2><p>A Fundação e Confiabilidade precisa permanecer homologada antes que este módulo passe a usar dados oficiais.</p><div className="planned-grid">{view === "dre" && ["DRE mensal e acumulada", "Resultado com e sem reserva", "Drill-down até a origem no PDF", "Exportação para Excel e PDF"].map((text) => <div key={text}>○ {text}</div>)}{view === "growth" && ["Meta de receita e ticket médio", "Funil de leads e propostas", "Cenários de ganho de escala", "Plano de ação priorizado"].map((text) => <div key={text}>○ {text}</div>)}{view === "people" && ["Folha por departamento", "Receita por colaborador", "Capacidade operacional", "Impacto de contratações"].map((text) => <div key={text}>○ {text}</div>)}{view === "insights" && ["Análises baseadas em regras", "Alertas por impacto", "Explicações fundamentadas", "Evolução futura com IA"].map((text) => <div key={text}>○ {text}</div>)}</div><button className="secondary-button" onClick={() => setView("cockpit")}>Voltar ao cockpit</button></section>}
      </main>

      {uploadOpen && <div className="modal-backdrop" role="presentation" onMouseDown={() => setUploadOpen(false)}><section className="upload-modal" role="dialog" aria-modal="true" aria-labelledby="upload-title" onMouseDown={(event) => event.stopPropagation()}><div className="modal-heading"><div><span className="section-kicker">NOVA IMPORTAÇÃO</span><h2 id="upload-title">Importar balancetes</h2></div><button aria-label="Fechar" onClick={() => setUploadOpen(false)}>×</button></div><div className="drop-zone" onDragOver={(event) => event.preventDefault()} onDrop={onDrop} onClick={() => inputRef.current?.click()}><span className="upload-symbol">↑</span><strong>Arraste um ou vários PDFs</strong><p>ou clique para selecionar os balancetes</p><small>O arquivo original será mantido para auditoria.</small></div><input ref={inputRef} hidden type="file" accept="application/pdf,.pdf" multiple onChange={onFileChange}/>{queuedFiles.length > 0 && <div className="queue"><strong>{queuedFiles.length} arquivo(s) selecionado(s)</strong>{queuedFiles.map((file, index) => <div key={`${file.name}-${index}`}><span className="file-mark">PDF</span><span>{file.name}</span><button aria-label={`Remover ${file.name}`} onClick={() => setQueuedFiles((current) => current.filter((_, itemIndex) => itemIndex !== index))}>×</button></div>)}</div>}<div className="modal-actions"><button className="secondary-button" onClick={() => setUploadOpen(false)}>Cancelar</button><button className="primary-button" disabled={!queuedFiles.length} onClick={processQueue}>Iniciar pré-validação</button></div></section></div>}
    </div>
  );
}
