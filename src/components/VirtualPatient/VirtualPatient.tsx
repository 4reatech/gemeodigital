/* ─────────────────────────────────────────────
   VirtualPatient.tsx — Manequim anatômico interativo do Onconexo
   Consumido por: EnsaioInSilico.tsx (coluna central do layout de simulação)

   RESPONSABILIDADES:
   ├── Renderiza o SVG anatômico (tronco + ombros + coxas + cabeça)
   ├── Destaca o órgão afetado automaticamente via detectarOrgao()
   ├── Permite clicar em qualquer órgão para focar/defocar
   ├── Recebe tratamentos por drag-and-drop (zona de soltar)
   └── Exibe lista de tratamentos aplicados na zona fixa de chips

   PROPS:
   - paciente:           objeto Paciente de mockPacientes.ts — usado em detectarOrgao()
                         para destacar o órgão correto ao carregar o paciente
   - appliedTreatments:  array de SimulationTreatment — listados na zona de chips
   - isDragOver:         booleano controlado pelo pai — ativa estilo de hover na zona de soltar
   - message:            texto dinâmico exibido na zona de feedback
                         (ex: "Nenhum tratamento aplicado", "Pembrolizumabe aplicado")
   - onDragOver:         forwarded ao <section> — ativa isDragOver no pai (EnsaioInSilico)
   - onDragLeave:        forwarded ao <section> — desativa isDragOver no pai
   - onDrop:             forwarded ao <section> — entrega o item solto ao pai para processar
   - onRemove(id):       chamado pelo chip de tratamento ao clicar no X — remove pelo id
   - onClear():          chamado pelo botão "Limpar simulação" — remove todos os tratamentos

   SVG ANATÔMICO — viewBox 300 × 430:
   ├── Gradientes (defs):
   │   ├── #sk          → gradiente de pele linear (diagonal, luz sup-esq) — membros e coxas
   │   ├── #sk-r        → gradiente esférico (radial) — cabeça, ombros, articulações
   │   ├── #sk-torso    → gradiente radial semi-transparente — tronco (deixa órgãos visíveis)
   │   ├── #sk-neck     → gradiente horizontal — pescoço
   │   └── #spec        → highlight especular branco (brilho 3-D) — cabeça e torso
   ├── Filtros (defs):
   │   ├── #f-glow      → blur + merge — aplicado ao órgão ativo (brilho ao selecionar)
   │   ├── #f-sh        → drop-shadow forte — coxas e cabeça
   │   └── #f-shl       → drop-shadow leve — elementos secundários
   ├── Clips (defs):
   │   ├── #clip-torso  → recorta todos os órgãos dentro do contorno do tronco
   │   └── #clip-head   → recorta o cérebro dentro da cabeça
   ├── Corpo:
   │   ├── Coxas (rect rx)    → iniciam em y=308 (base do tronco), 100px de altura
   │   ├── Tronco (path)      → silhueta bezier ombro→cintura→quadril, fill semi-transparente
   │   ├── Órgãos (g clipPath="clip-torso") → ver ÓRGÃOS abaixo
   │   ├── Outline do tronco  → stroke #94a3b8 por cima dos órgãos
   │   ├── Ombros (ellipse)   → cx=62 / cx=238, gradiente esférico
   │   ├── Pescoço (rect rx)  → x=134, y=82, gradiente horizontal
   │   └── Cabeça (ellipse)   → cx=150, cy=46, rx=34, ry=42
   └── ÓRGÃOS (dentro do clip-torso, clicáveis):
       ├── pulmoes   → 2 elipses rosa (cx=110/188, cy=168, rx=34, ry=46)
       ├── coracao   → path em forma de coração (centro cx≈150, cy≈182–220)
       ├── figado    → path bezier lobo direito dominante (lado direito do tronco)
       ├── estomago  → elipse rosa (cx=114, cy=234, rx=28, ry=24)
       ├── baco      → elipse roxa pequena (cx=84, cy=224, rx=16, ry=22)
       ├── vesicula  → elipse verde pequena (cx=172, cy=256, rx=13, ry=12)
       ├── pancreas  → path alongado diagonal (y≈260–274, entre cx=106–202)
       ├── rins      → 2 elipses vermelhas (cx=96/200, cy=262, rx=16, ry=26)
       ├── intestino → elipse laranja + linhas de dobras (cx=150, cy=280)
       ├── colon     → formato U (rects + path curvo, y≈262–316)
       ├── bexiga    → elipse azul (cx=150, cy=305, rx=24, ry=15)
       ├── prostata  → elipse roxa pequena — só renderiza se orgaoSel === 'prostata'
       ├── mama      → 2 elipses — só renderiza se orgaoSel === 'mama'
       ├── pele      → 3 manchas escuras (melanoma) — só renderiza se orgaoSel === 'pele'
       └── cerebro   → elipse dentro de clip-head — só renderiza se orgaoSel === 'cerebro'

   FUNÇÕES INTERNAS:
   - detectarOrgao(diag?)   → mapeia texto do diagnóstico para { id, nome } do órgão
                               ex: "CPNPC" → { id:'pulmoes', nome:'Pulmões' }
                               retorna null se diagnóstico desconhecido
   - op(id)                 → opacidade do grupo de órgão:
                               sem seleção → 0.92 (todos visíveis)
                               selecionado → 1.00 | outros → 0.20
   - cls(id)                → classes CSS do grupo: 'orgao-g' + 'orgao-g--ativo' se selecionado
   - clicarOrgao(id)        → toggle: clica no ativo volta ao afetado; clica em outro seleciona
   - badge (computed)       → objeto { texto, variante } para o badge acima do manequim:
                               variante 'red' = área afetada pelo câncer
                               variante 'blue' = órgão selecionado manualmente

   ESTADO:
   - orgaoSel (useState)    → id do órgão atualmente em foco (string | null)
                               inicializado com orgaoAfetado?.id ao montar
                               sincronizado via useEffect quando paciente.id muda
   ───────────────────────────────────────────── */

import { useState, useEffect } from 'react';
import type { DragEvent } from 'react';
import type { Paciente } from '../../types/paciente';
import type { SimulationSummary, SimulationTreatment } from '../../types/simulacao';
import type { DigitalTwinApi } from '../../utils/api';
import { AppliedTreatmentChip } from '../AppliedTreatmentChip/AppliedTreatmentChip';
import './VirtualPatient.css';

type PropsPacienteVirtual = {
  paciente?: Paciente;
  digitalTwin?: DigitalTwinApi | null;
  summary?: SimulationSummary;
  appliedTreatments: SimulationTreatment[];
  isDragOver: boolean;
  message: string;
  pending?: boolean;
  onDragOver: (event: DragEvent<HTMLElement>) => void;
  onDragLeave: () => void;
  onDrop: (event: DragEvent<HTMLElement>) => void;
  onRemove: (id: string) => void;
  onClear?: () => void;
};

/* Mapeamento diagnóstico → id de grupo de órgão */
function detectarOrgao(diag?: string): { id: string; nome: string } | null {
  const t = (diag ?? '').toLowerCase();
  if (t.includes('pulmon') || t.includes('cpnpc') || t.includes('nsclc')) return { id: 'pulmoes',   nome: 'Pulmões'         };
  if (t.includes('melanoma'))                                              return { id: 'pele',      nome: 'Pele (Melanoma)' };
  if (t.includes('renal')   || t.includes('rim'))                         return { id: 'rins',      nome: 'Rins'            };
  if (t.includes('pancrea'))                                               return { id: 'pancreas',  nome: 'Pâncreas'        };
  if (t.includes('figado')  || t.includes('hepat'))                       return { id: 'figado',    nome: 'Fígado'          };
  if (t.includes('cerebro') || t.includes('glioma') || t.includes('cerebral')) return { id: 'cerebro', nome: 'Cérebro'    };
  if (t.includes('mama')    || t.includes('breast'))                      return { id: 'mama',      nome: 'Mama'            };
  if (t.includes('prostata'))                                              return { id: 'prostata',  nome: 'Próstata'        };
  if (t.includes('bexiga')  || t.includes('vesical'))                     return { id: 'bexiga',    nome: 'Bexiga'          };
  if (t.includes('colorretal') || t.includes('colon') || t.includes('reto')) return { id: 'colon', nome: 'Cólon'           };
  return null;
}

/* Nomes legíveis para todos os órgãos clicáveis */
const NOME_ORGAO: Record<string, string> = {
  pulmoes:  'Pulmões',   coracao:  'Coração',      figado:   'Fígado',
  pancreas: 'Pâncreas',  rins:     'Rins',          bexiga:   'Bexiga',
  colon:    'Cólon',     baco:     'Baço',          prostata: 'Próstata',
  mama:     'Mama',      cerebro:  'Cérebro',       intestino:'Intestino Delgado',
  pele:     'Melanoma',  estomago: 'Estômago',      vesicula: 'Vesícula Biliar',
};

type DetalheOrgao = {
  titulo: string;
  descricao: string;
  itens: Array<{ label: string; valor: string }>;
  limiar?: string;
};

type VisualModelApi = NonNullable<DigitalTwinApi['visualModel']>;
type VisualPrimaryOrgan = VisualModelApi['primaryOrgan'];
type VisualSurveillanceOrgan = VisualModelApi['surveillanceOrgans'][number];

function clampOpacity(value: number) {
  return Math.min(1, Math.max(0.12, value));
}

function simulationHasResult(summary?: SimulationSummary) {
  return Boolean(summary?.comparativo90d?.comTratamento90d != null || summary?.tumor90dValores?.some((item) => item.volume != null));
}

function formatSource(value: unknown) {
  if (value == null || value === '') return 'Não informada';
  if (typeof value === 'string') return value;
  if (typeof value !== 'object' || Array.isArray(value)) return String(value);

  const source = value as Record<string, unknown>;
  const fileName = typeof source.file_name === 'string' ? source.file_name : '';
  const documentType = typeof source.document_type === 'string' ? source.document_type : '';
  const sourceType = typeof source.type === 'string' ? source.type : '';
  const sourceId = typeof source.id === 'string' ? source.id : '';

  if (fileName) return documentType ? `${fileName} (${documentType})` : fileName;
  if (sourceType && sourceId) return `${sourceType} #${sourceId}`;
  if (sourceType) return sourceType;
  if (sourceId) return `Documento #${sourceId}`;
  return 'Fonte clínica estruturada';
}

function formatClinicalValue(value: unknown, unit?: string) {
  if (value == null || value === '') return 'Ausente';
  if (typeof value === 'number' && Number.isFinite(value)) return `${value}${unit ? ` ${unit}` : ''}`;
  if (typeof value === 'object') return `${formatSource(value)}${unit ? ` ${unit}` : ''}`;
  return `${value}${unit ? ` ${unit}` : ''}`;
}

function detalheDoOrgao(
  orgaoId: string | null,
  primaryId: string | undefined,
  visualOrgan: VisualPrimaryOrgan | undefined,
  surveillanceById: Map<string, VisualSurveillanceOrgan>,
): DetalheOrgao | null {
  if (!orgaoId) return null;
  if (visualOrgan && orgaoId === primaryId) {
    return {
      titulo: `${visualOrgan.label || NOME_ORGAO[orgaoId] || 'Sítio tumoral'} - estado tumoral`,
      descricao: visualOrgan.volumeEstimated
        ? 'Parâmetro estimado: faltam medidas de imagem completas para individualizacao total.'
        : 'Parâmetro individualizado a partir dos dados clínicos e exames do paciente.',
      itens: [
        { label: 'Volume atual', valor: formatClinicalValue(visualOrgan.volumeCm3, 'cm3') },
        { label: 'Taxa r', valor: formatClinicalValue(visualOrgan.growthRateR, '/dia') },
        { label: 'IAMT', valor: formatClinicalValue(visualOrgan.iamt) },
        { label: 'Fonte volume', valor: formatSource(visualOrgan.volumeSource) },
      ],
      limiar: visualOrgan.volumeNote || 'Clique nos órgãos de vigilância para revisar toxicidade basal.',
    };
  }

  const surveillance = surveillanceById.get(orgaoId);
  if (surveillance) {
    return {
      titulo: `${surveillance.label || NOME_ORGAO[orgaoId] || 'Órgão'} - vigilância`,
      descricao: `Risco ${surveillance.severity || 'LOW'} calculado com exames basais e protocolo selecionado.`,
      itens: (surveillance.basis || []).map((item) => ({
        label: item.label,
        valor: `${formatClinicalValue(item.value, item.unit)}${item.source ? ` (${formatSource(item.source)})` : ''}`,
      })),
      limiar: surveillance.threshold,
    };
  }

  return {
    titulo: NOME_ORGAO[orgaoId] || 'Órgão selecionado',
    descricao: 'Não há marcador especifico vinculado a este órgão no modelo atual do paciente.',
    itens: [{ label: 'Origem', valor: 'Sem evidência clínica vinculada' }],
  };
}

export function VirtualPatient({
  paciente,
  digitalTwin,
  summary,
  appliedTreatments,
  isDragOver,
  message,
  pending = false,
  onDragOver,
  onDragLeave,
  onDrop,
  onRemove,
  onClear,
}: PropsPacienteVirtual) {
  const visualOrgan = digitalTwin?.visualModel?.primaryOrgan;
  const orgaoAfetado = visualOrgan?.id
    ? { id: visualOrgan.id, nome: visualOrgan.label || NOME_ORGAO[visualOrgan.id] || 'Sítio tumoral' }
    : detectarOrgao(paciente?.diagnostico);
  const surveillanceOrgans = digitalTwin?.visualModel?.surveillanceOrgans ?? [];
  const surveillanceById = new Map(surveillanceOrgans.map((orgao) => [orgao.id, orgao]));

  /* Órgão selecionado: inicia no órgão afetado pelo câncer (se houver) */
  const [orgaoSel, setOrgaoSel] = useState<string | null>(orgaoAfetado?.id ?? null);

  /* Sincroniza quando o paciente muda */
  useEffect(() => {
    setOrgaoSel(orgaoAfetado?.id ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paciente?.id]);

  /* Clique num órgão: seleciona ou volta ao afetado */
  function clicarOrgao(id: string) {
    setOrgaoSel(prev => (prev === id ? (orgaoAfetado?.id ?? null) : id));
  }

  /* Opacidade de cada grupo de órgão */
  function op(id: string): number {
    const isPrimary = id === orgaoAfetado?.id;
    const surveillance = surveillanceById.get(id);
    const primaryIntensity = simulationHasResult(summary)
      ? visualOrgan?.projectedIntensity90d ?? visualOrgan?.intensity ?? 0.76
      : visualOrgan?.intensity ?? 0.76;
    if (!orgaoSel) {
      if (isPrimary) return clampOpacity(0.34 + primaryIntensity * 0.66);
      if (surveillance) return clampOpacity(0.24 + Number(surveillance.intensity ?? 0.22) * 0.5);
      return 0.72;
    }
    if (orgaoSel === id) return 1;
    if (isPrimary) return clampOpacity(0.24 + primaryIntensity * 0.46);
    if (surveillance) return clampOpacity(0.22 + Number(surveillance.intensity ?? 0.22) * 0.42);
    return 0.14;
  }

  /* Classes CSS para o grupo de órgão */
  function cls(id: string): string {
    return `orgao-g${orgaoSel === id ? ' órgão-g--ativo' : ''}${surveillanceById.has(id) ? ' órgão-g--vigilância' : ''}`;
  }

  const detalheOrgao = detalheDoOrgao(orgaoSel, orgaoAfetado?.id, visualOrgan, surveillanceById);

  /* Badge dinâmico acima do boneco */
  const badge = orgaoSel
    ? orgaoSel === orgaoAfetado?.id
      ? { texto: `${orgaoAfetado.nome} · Área afetada`, variante: 'red' as const }
      : { texto: `${NOME_ORGAO[orgaoSel] ?? orgaoSel} · Órgão selecionado`, variante: 'blue' as const }
    : orgaoAfetado
      ? { texto: `${orgaoAfetado.nome} · Área afetada`, variante: 'red' as const }
      : null;

  return (
    <section className="paciente-virtual">
      {/* Container principal com 3 zonas fixas */}
      <div className="boneco-virtual">
        {/* ZONA A: Área dos chips */}
        <div className="boneco-virtual__chips-area">
          <div className="boneco-virtual__chips-container">
            {appliedTreatments.length > 0 ? (
              appliedTreatments.map((t) => (
                <AppliedTreatmentChip key={t.id} treatment={t} onRemove={onRemove} pequeno compact pending={pending} />
              ))
            ) : (
              <p className="boneco-virtual__mensagem-vazia">Nenhum medicamento selecionado</p>
            )}
          </div>
          {appliedTreatments.length > 0 && onClear && (
            <button
              type="button"
              className="boneco-virtual__botao-limpar"
              onClick={() => {
                if (confirm('Deseja limpar todos os medicamentos aplicados?')) {
                  onClear();
                }
              }}
            >
              Limpar medicamentos
            </button>
          )}
        </div>

        {/* ZONA B: Boneco central + drag-and-drop */}
        <div
          className={`boneco-virtual__modelo ${isDragOver ? 'esta-arrastando' : ''} ${appliedTreatments.length ? 'tem-tratamento' : ''}`}
          onDragOver={onDragOver}
          onDragLeave={onDragLeave}
          onDrop={onDrop}
        >
          <div className="boneco-virtual__modelo-wrapper">
            <div className="modelo-paciente">
              {/* Badge do órgão selecionado / afetado */}
              {badge && (
                <div className={`modelo-paciente__badge modelo-paciente__badge--${badge.variante}`}>
                  <span className="modelo-paciente__badge-ponto" />
                  {badge.texto}
                </div>
              )}

              <svg
                className="modelo-paciente__svg"
                viewBox="0 0 300 430"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
                aria-label="Modelo anatômico 3D interativo do paciente"
              >
                <defs>
                  <linearGradient id="sk" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%"   stopColor="#f6f8fc" />
                    <stop offset="28%"  stopColor="#dce4f2" />
                    <stop offset="66%"  stopColor="#8898c0" />
                    <stop offset="100%" stopColor="#1a243e" />
                  </linearGradient>
                  <radialGradient id="sk-r" cx="36%" cy="28%" r="64%">
                    <stop offset="0%"   stopColor="#f8fafd" />
                    <stop offset="52%"  stopColor="#dce4f0" />
                    <stop offset="100%" stopColor="#1a243e" />
                  </radialGradient>
                  <radialGradient id="sk-torso" cx="33%" cy="27%" r="72%">
                    <stop offset="0%"   stopColor="rgba(246,248,252,0.42)" />
                    <stop offset="42%"  stopColor="rgba(220,228,242,0.32)" />
                    <stop offset="78%"  stopColor="rgba(100,118,168,0.22)" />
                    <stop offset="100%" stopColor="rgba(18,24,46,0.52)"    />
                  </radialGradient>
                  <linearGradient id="sk-neck" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%"   stopColor="#f6f8fc" />
                    <stop offset="55%"  stopColor="#dce4f0" />
                    <stop offset="100%" stopColor="#475a8c" />
                  </linearGradient>
                  <radialGradient id="spec" cx="26%" cy="20%" r="52%">
                    <stop offset="0%"   stopColor="rgba(255,255,255,0.65)" />
                    <stop offset="100%" stopColor="rgba(255,255,255,0)"    />
                  </radialGradient>
                  <clipPath id="clip-torso">
                    <path d="
                      M 86 108
                      C 74 108, 70 122, 72 156
                      C 74 188, 98 218, 104 238
                      C 104 258, 100 274, 102 308
                      L 198 308
                      C 200 274, 196 258, 196 238
                      C 202 218, 226 188, 228 156
                      C 230 122, 226 108, 214 108
                      Q 186 100, 168 104
                      C 162 106, 150 106, 138 104
                      Q 118 100, 86 108 Z
                    "/>
                  </clipPath>
                  <clipPath id="clip-head">
                    <ellipse cx="150" cy="46" rx="36" ry="42" />
                  </clipPath>
                  <filter id="f-glow" x="-70%" y="-70%" width="240%" height="240%">
                    <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b" />
                    <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
                  </filter>
                  <filter id="f-sh" x="-28%" y="-12%" width="156%" height="132%">
                    <feDropShadow dx="3" dy="7" stdDeviation="9" floodColor="rgba(18,24,46,0.30)" />
                  </filter>
                  <filter id="f-shl" x="-22%" y="-10%" width="144%" height="124%">
                    <feDropShadow dx="2" dy="4" stdDeviation="5" floodColor="rgba(18,24,46,0.18)" />
                  </filter>
                </defs>

                <rect x="100" y="308" width="46" height="100" rx="22"
                  fill="url(#sk)" filter="url(#f-sh)"
                  transform="rotate(2,123,308)" />
                <rect x="154" y="308" width="46" height="100" rx="22"
                  fill="url(#sk)" filter="url(#f-sh)"
                  transform="rotate(-2,177,308)" />

                <path
                  d="
                    M 86 108
                    C 74 108, 70 122, 72 156
                    C 74 188, 98 218, 104 238
                    C 104 258, 100 274, 102 308
                    L 198 308
                    C 200 274, 196 258, 196 238
                    C 202 218, 226 188, 228 156
                    C 230 122, 226 108, 214 108
                    Q 186 100, 168 104
                    C 162 106, 150 106, 138 104
                    Q 118 100, 86 108 Z
                  "
                  fill="url(#sk-torso)"
                />

                <g clipPath="url(#clip-torso)">
                  <g data-organ="pulmoes" className={cls('pulmoes')}
                    opacity={op('pulmoes')}
                    filter={orgaoSel === 'pulmoes' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('pulmoes')}
                  >
                    <ellipse cx="110" cy="168" rx="34" ry="46"
                      fill={orgaoSel === 'pulmoes' ? '#ef4444' : '#fda4af'} />
                    <ellipse cx="110" cy="168" rx="34" ry="46"
                      fill="none" stroke={orgaoSel === 'pulmoes' ? '#b91c1c' : '#fb7185'} strokeWidth="1.5" />
                    <title>Pulmão esquerdo</title>
                  </g>

                  <g data-organ="pulmoes" className={cls('pulmoes')}
                    opacity={op('pulmoes')}
                    filter={orgaoSel === 'pulmoes' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('pulmoes')}
                  >
                    <ellipse cx="188" cy="168" rx="34" ry="46"
                      fill={orgaoSel === 'pulmoes' ? '#ef4444' : '#fda4af'} />
                    <ellipse cx="188" cy="168" rx="34" ry="46"
                      fill="none" stroke={orgaoSel === 'pulmoes' ? '#b91c1c' : '#fb7185'} strokeWidth="1.5" />
                    <title>Pulmão direito</title>
                  </g>

                  <g data-organ="coracao" className={`${cls('coracao')} orgao-coracao`}
                    opacity={op('coracao')}
                    filter={orgaoSel === 'coracao' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('coracao')}
                  >
                    <path
                      d="M 150 182
                         C 150 171, 136 162, 126 167
                         C 116 172, 114 184, 121 194
                         L 150 220 L 179 194
                         C 186 184, 184 172, 174 167
                         C 164 162, 150 171, 150 182 Z"
                      fill={orgaoSel === 'coracao' ? '#dc2626' : '#f87171'} />
                    <path
                      d="M 150 182
                         C 150 171, 136 162, 126 167
                         C 116 172, 114 184, 121 194
                         L 150 220 L 179 194
                         C 186 184, 184 172, 174 167
                         C 164 162, 150 171, 150 182 Z"
                      fill="none" stroke={orgaoSel === 'coracao' ? '#991b1b' : '#ef4444'} strokeWidth="1.5" />
                    <title>Coração</title>
                  </g>

                  <path d="M 78 200 Q 150 214, 222 200"
                    stroke="rgba(148,163,184,0.50)" strokeWidth="2" />

                  <g data-organ="figado" className={cls('figado')}
                    opacity={op('figado')}
                    filter={orgaoSel === 'figado' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('figado')}
                  >
                    <path
                      d="M 148 218 C 144 210, 180 208, 198 218
                         C 210 226, 208 250, 196 257
                         C 180 262, 160 256, 148 246
                         C 140 238, 138 228, 148 218 Z"
                      fill={orgaoSel === 'figado' ? '#b45309' : '#a16207'} />
                    <path
                      d="M 148 218 C 144 210, 180 208, 198 218
                         C 210 226, 208 250, 196 257
                         C 180 262, 160 256, 148 246
                         C 140 238, 138 228, 148 218 Z"
                      fill="none" stroke={orgaoSel === 'figado' ? '#92400e' : '#ca8a04'} strokeWidth="1.5" />
                    <title>Fígado</title>
                  </g>

                  <g data-organ="estomago" className={cls('estomago')}
                    opacity={op('estomago')}
                    filter={orgaoSel === 'estomago' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('estomago')}
                  >
                    <ellipse cx="124" cy="234" rx="22" ry="20"
                      fill={orgaoSel === 'estomago' ? '#ec4899' : '#f9a8d4'} />
                    <ellipse cx="124" cy="234" rx="22" ry="20"
                      fill="none" stroke={orgaoSel === 'estomago' ? '#be185d' : '#f472b6'} strokeWidth="1.5" />
                    <title>Estômago</title>
                  </g>

                  <g data-organ="baco" className={cls('baco')}
                    opacity={op('baco')}
                    filter={orgaoSel === 'baco' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('baco')}
                  >
                    <ellipse cx="108" cy="224" rx="10" ry="18"
                      fill={orgaoSel === 'baco' ? '#7c3aed' : '#a78bfa'} />
                    <ellipse cx="108" cy="224" rx="10" ry="18"
                      fill="none" stroke={orgaoSel === 'baco' ? '#6d28d9' : '#8b5cf6'} strokeWidth="1.5" />
                    <title>Baço</title>
                  </g>

                  <g data-organ="vesicula" className={cls('vesicula')}
                    opacity={op('vesicula')}
                    filter={orgaoSel === 'vesicula' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('vesicula')}
                  >
                    <ellipse cx="172" cy="256" rx="13" ry="12"
                      fill={orgaoSel === 'vesicula' ? '#65a30d' : '#a3e635'} />
                    <ellipse cx="172" cy="256" rx="13" ry="12"
                      fill="none" stroke={orgaoSel === 'vesicula' ? '#4d7c0f' : '#84cc16'} strokeWidth="1.5" />
                    <title>Vesícula biliar</title>
                  </g>

                  <g data-organ="pancreas" className={cls('pancreas')}
                    opacity={op('pancreas')}
                    filter={orgaoSel === 'pancreas' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('pancreas')}
                  >
                    <path
                      d="M 106 260 C 100 252, 116 246, 150 250
                         C 180 254, 197 258, 195 266
                         C 193 274, 178 274, 150 270
                         C 116 266, 104 270, 106 260 Z"
                      fill={orgaoSel === 'pancreas' ? '#f59e0b' : '#fde68a'} />
                    <path
                      d="M 106 260 C 100 252, 116 246, 150 250
                         C 180 254, 197 258, 195 266
                         C 193 274, 178 274, 150 270
                         C 116 266, 104 270, 106 260 Z"
                      fill="none" stroke={orgaoSel === 'pancreas' ? '#d97706' : '#fbbf24'} strokeWidth="1.5" />
                    <title>Pâncreas</title>
                  </g>

                  <g data-organ="rins" className={cls('rins')}
                    opacity={op('rins')}
                    filter={orgaoSel === 'rins' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('rins')}
                  >
                    <ellipse cx="114" cy="262" rx="12" ry="22"
                      fill={orgaoSel === 'rins' ? '#dc2626' : '#fca5a5'} />
                    <ellipse cx="114" cy="262" rx="12" ry="22"
                      fill="none" stroke={orgaoSel === 'rins' ? '#b91c1c' : '#f87171'} strokeWidth="1.5" />
                    <title>Rim esquerdo</title>
                  </g>

                  <g data-organ="rins" className={cls('rins')}
                    opacity={op('rins')}
                    filter={orgaoSel === 'rins' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('rins')}
                  >
                    <ellipse cx="184" cy="262" rx="12" ry="22"
                      fill={orgaoSel === 'rins' ? '#dc2626' : '#fca5a5'} />
                    <ellipse cx="184" cy="262" rx="12" ry="22"
                      fill="none" stroke={orgaoSel === 'rins' ? '#b91c1c' : '#f87171'} strokeWidth="1.5" />
                    <title>Rim direito</title>
                  </g>

                  <g data-organ="intestino" className={cls('intestino')}
                    opacity={op('intestino')}
                    filter={orgaoSel === 'intestino' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('intestino')}
                  >
                    <ellipse cx="150" cy="280" rx="38" ry="20"
                      fill={orgaoSel === 'intestino' ? '#f97316' : '#fed7aa'} />
                    <ellipse cx="150" cy="280" rx="38" ry="20"
                      fill="none" stroke={orgaoSel === 'intestino' ? '#ea580c' : '#fb923c'} strokeWidth="1.5" />
                    <path d="M 118 274 Q 138 267, 160 274 Q 180 281, 186 280"
                      stroke={orgaoSel === 'intestino' ? '#ea580c' : '#fb923c'}
                      strokeWidth="2" strokeLinecap="round" />
                    <path d="M 114 282 Q 136 276, 158 282 Q 178 288, 184 287"
                      stroke={orgaoSel === 'intestino' ? '#ea580c' : '#fb923c'}
                      strokeWidth="2" strokeLinecap="round" />
                    <title>Intestino delgado</title>
                  </g>

                  <g data-organ="colon" className={cls('colon')}
                    opacity={op('colon')}
                    filter={orgaoSel === 'colon' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('colon')}
                  >
                    <rect x="180" y="264" width="16" height="36" rx="8"
                      fill={orgaoSel === 'colon' ? '#d97706' : '#fbbf24'} />
                    <rect x="102" y="262" width="94" height="14" rx="7"
                      fill={orgaoSel === 'colon' ? '#d97706' : '#fbbf24'} />
                    <rect x="102" y="264" width="16" height="36" rx="8"
                      fill={orgaoSel === 'colon' ? '#d97706' : '#fbbf24'} />
                    <path d="M 104 301 Q 150 308, 196 301"
                      stroke={orgaoSel === 'colon' ? '#d97706' : '#fbbf24'}
                      strokeWidth="12" strokeLinecap="round" />
                    <title>Intestino grosso (cólon)</title>
                  </g>

                  <g data-organ="bexiga" className={cls('bexiga')}
                    opacity={op('bexiga')}
                    filter={orgaoSel === 'bexiga' ? 'url(#f-glow)' : undefined}
                    onClick={() => clicarOrgao('bexiga')}
                  >
                    <ellipse cx="150" cy="298" rx="22" ry="10"
                      fill={orgaoSel === 'bexiga' ? '#2563eb' : '#93c5fd'} />
                    <ellipse cx="150" cy="298" rx="22" ry="10"
                      fill="none" stroke={orgaoSel === 'bexiga' ? '#1d4ed8' : '#60a5fa'} strokeWidth="1.5" />
                    <title>Bexiga</title>
                  </g>

                  {orgaoSel === 'prostata' && (
                    <g data-organ="prostata" className={cls('prostata')}
                      opacity={op('prostata')} filter="url(#f-glow)"
                      onClick={() => clicarOrgao('prostata')}
                    >
                      <ellipse cx="150" cy="302" rx="11" ry="8"
                        fill="#8b5cf6" />
                      <title>Próstata</title>
                    </g>
                  )}

                  {orgaoSel === 'mama' && (
                    <g data-organ="mama" className={cls('mama')}
                      opacity={op('mama')} filter="url(#f-glow)"
                      onClick={() => clicarOrgao('mama')}
                    >
                      <ellipse cx="118" cy="202" rx="20" ry="17" fill="#f43f5e" />
                      <ellipse cx="182" cy="202" rx="20" ry="17" fill="#f43f5e" />
                      <title>Mama</title>
                    </g>
                  )}

                  {orgaoSel === 'pele' && (
                    <g data-organ="pele" className={cls('pele')}
                      opacity={op('pele')} filter="url(#f-glow)"
                      onClick={() => clicarOrgao('pele')}
                    >
                      <ellipse cx="106" cy="148" rx="10" ry="8"  fill="#7c2d12" />
                      <ellipse cx="186" cy="210" rx="9"  ry="7"  fill="#7c2d12" />
                      <ellipse cx="110" cy="262" rx="8"  ry="6"  fill="#7c2d12" />
                      <title>Pele (Melanoma)</title>
                    </g>
                  )}
                </g>

                <path
                  d="
                    M 86 108
                    C 74 108, 70 122, 72 156
                    C 74 188, 98 218, 104 238
                    C 104 258, 100 274, 102 308
                    L 198 308
                    C 200 274, 196 258, 196 238
                    C 202 218, 226 188, 228 156
                    C 230 122, 226 108, 214 108
                    Q 186 100, 168 104
                    C 162 106, 150 106, 138 104
                    Q 118 100, 86 108 Z
                  "
                  stroke="#94a3b8" strokeWidth="1.3"
                />
                <path
                  d="M 90 112 C 80 124, 76 150, 78 178 L 98 170 C 94 148, 90 130, 100 116 Z"
                  fill="url(#spec)"
                />

                <ellipse cx="62"  cy="116" rx="24" ry="22" fill="url(#sk-r)" opacity="0.72" />
                <ellipse cx="238" cy="116" rx="24" ry="22" fill="url(#sk-r)" opacity="0.72" />
                <rect x="134" y="82" width="32" height="30" rx="13"
                  fill="url(#sk-neck)"
                  stroke="#94a3b8" strokeWidth="1" />
                <ellipse cx="150" cy="46" rx="34" ry="42"
                  fill="url(#sk-r)"
                  stroke="#94a3b8" strokeWidth="1.3"
                  filter="url(#f-sh)" />
                <ellipse cx="132" cy="28" rx="16" ry="12" fill="url(#spec)" />
                {orgaoSel === 'cerebro' && (
                  <g data-organ="cerebro" className={cls('cerebro')}
                    opacity={op('cerebro')} filter="url(#f-glow)"
                    onClick={() => clicarOrgao('cerebro')}
                    clipPath="url(#clip-head)"
                  >
                    <ellipse cx="150" cy="36" rx="28" ry="26" fill="#f43f5e" />
                    <title>Cérebro</title>
                  </g>
                )}

                <ellipse cx="138" cy="48" rx="5.5" ry="6.5" fill="#1e293b" opacity="0.85" />
                <ellipse cx="162" cy="48" rx="5.5" ry="6.5" fill="#1e293b" opacity="0.85" />
                <ellipse cx="136" cy="44" rx="2.2" ry="2.4" fill="rgba(255,255,255,0.60)" />
                <ellipse cx="160" cy="44" rx="2.2" ry="2.4" fill="rgba(255,255,255,0.60)" />
                <path d="M 146 57 Q 150 63 154 57"
                  stroke="#64748b" strokeWidth="1.3" strokeLinecap="round" />
                <path d="M 138 70 Q 150 79 162 70"
                  stroke="#64748b" strokeWidth="1.8" strokeLinecap="round" />

                <circle cx="150" cy="172" r="26"
                  stroke="rgba(179,0,0,0.36)" strokeWidth="1.6"
                  strokeDasharray="4 3"
                  className="modelo-paciente__pulso modelo-paciente__pulso--um" />
                <circle cx="150" cy="172" r="42"
                  stroke="rgba(217,119,6,0.24)" strokeWidth="1.3"
                  strokeDasharray="5 4"
                  className="modelo-paciente__pulso modelo-paciente__pulso--dois" />
              </svg>

              <p className="modelo-paciente__dica">
                Clique em um órgão para explorar
              </p>
              {detalheOrgao ? (
                <div className="modelo-paciente__detalhe-orgao" aria-live="polite">
                  <strong>{detalheOrgao.titulo}</strong>
                  <span>{detalheOrgao.descricao}</span>
                  <dl>
                    {detalheOrgao.itens.map((item) => (
                      <div key={`${item.label}-${item.valor}`}>
                        <dt>{item.label}</dt>
                        <dd>{item.valor}</dd>
                      </div>
                    ))}
                  </dl>
                  {detalheOrgao.limiar ? <small>{detalheOrgao.limiar}</small> : null}
                </div>
              ) : null}
            </div>

            <p
              className={`paciente-virtual__dica-arraste ${isDragOver ? 'esta-arrastando' : ''}`}
              aria-live="polite"
            >
              {isDragOver ? 'Solte para aplicar' : 'Arraste um tratamento'}
            </p>
            {message ? (
              <p className="paciente-virtual__mensagem-simulacao" aria-live="polite">
                {pending ? `${appliedTreatments.length} tratamento(s) prontos para simulação` : message}
              </p>
            ) : null}
          </div>
        </div>


      </div>
    </section>
  );
}


