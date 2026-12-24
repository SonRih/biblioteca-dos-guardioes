import { useState, type ReactNode } from 'react';
import { Link } from 'react-router';

import { cn } from '../../shared/cn';
import { HelpTip } from '../../shared/ui/HelpTip';
import { ImportSources, PlayniteImport } from './ImportSources';
import { IMPORT_GUIDE_PATH, importStep } from './import-steps';
import { SourceHub } from './SourceHub';
import { SteamConnect } from './SteamConnect';
import { useImportOverview } from './use-import-overview';
import { ZeradosImport } from './ZeradosImport';

const STEPS = [
  'Escolher a fonte',
  'Conectar ou enviar',
  'Procurando',
  'Revisar o que precisa',
  'Pronto',
] as const;

type Source = 'steam' | 'playnite' | 'csv' | 'all';

const SOURCES: { key: Exclude<Source, 'all'>; title: string; text: string }[] = [
  {
    key: 'steam',
    title: 'Steam',
    text: 'Cole o link do seu perfil. Traz seus jogos e o tempo de cada um.',
  },
  {
    key: 'playnite',
    title: 'Playnite (GOG, Epic e outras lojas)',
    text: 'Um arquivo gerado pelo Playnite com tudo o que você tem nas lojas.',
  },
  {
    key: 'csv',
    title: 'Planilha de jogos zerados',
    text: 'Uma lista simples com o que você já terminou e quando.',
  },
];

function Stepper({ current }: { current: number }) {
  return (
    <ol aria-label="Passos da importação" className="flex flex-wrap gap-2 text-sm">
      {STEPS.map((label, index) => {
        const step = index + 1;
        return (
          <li
            key={label}
            aria-current={step === current ? 'step' : undefined}
            className={cn(
              'flex items-center gap-2 rounded-full border px-3 py-1',
              step === current
                ? 'border-accent bg-accent/15 text-accent'
                : step < current
                  ? 'border-border text-text'
                  : 'border-border text-muted',
            )}
          >
            <span aria-hidden="true">{step < current ? '✓' : String(step)}</span>
            <span>{label}</span>
            {step < current && <span className="sr-only"> (feito)</span>}
          </li>
        );
      })}
    </ol>
  );
}

function SourceChoice({ onPick }: { onPick: (source: Source) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <ul aria-label="Escolha de onde trazer seus jogos" className="grid gap-3 md:grid-cols-2">
        {SOURCES.map((source) => (
          <li key={source.key}>
            <button
              type="button"
              onClick={() => {
                onPick(source.key);
              }}
              className="flex h-full w-full flex-col items-start gap-1 rounded-xl border border-border bg-surface p-4 text-left hover:border-accent"
            >
              <span className="font-medium">{source.title}</span>
              <span className="text-sm text-muted">{source.text}</span>
            </button>
          </li>
        ))}
        <li>
          <Link
            to="/biblioteca/adicionar"
            className="flex h-full flex-col gap-1 rounded-xl border border-border bg-surface p-4 hover:border-accent"
          >
            <span className="font-medium">Jogos de fora</span>
            <span className="text-sm text-muted">
              Console antigo, jogo sem loja ou emprestado: adicione um a um, sem importar nada.
            </span>
          </Link>
        </li>
      </ul>
      <button
        type="button"
        onClick={() => {
          onPick('all');
        }}
        className="w-fit text-sm text-muted underline hover:text-text"
      >
        Mostrar todas as opções de uma vez
      </button>
    </div>
  );
}

/**
 * Assistente em passos da tela Importar (Fase 13E): escolher a fonte → conectar/enviar →
 * procurando → revisar só o que precisa → pronto. Quem já tem fontes conectadas vê a
 * central (`SourceHub`), com o passo atual no topo e a revisão embaixo.
 */
export function ImportWizard({ children }: { children?: ReactNode }) {
  const overview = useImportOverview();
  const [source, setSource] = useState<Source | null>(null);
  const step = importStep(overview);
  // Escolhida a fonte, a tela dela fica (mesmo depois de conectar) para mostrar o resultado.
  const guided = source !== 'all' && (source !== null || !overview.hasAccounts);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <Stepper current={source && !overview.hasAccounts ? 2 : step} />
        <HelpTip label="o que cada passo faz">
          Primeiro você escolhe de onde vêm os jogos. Depois conecta ou envia o arquivo; o app
          procura cada jogo no catálogo; você revisa só o que ele não teve certeza; e então os jogos
          entram na Biblioteca com o status que você escolher. Nada entra sem a sua confirmação.
        </HelpTip>
        <Link to={IMPORT_GUIDE_PATH} className="text-sm text-accent hover:underline">
          Como importar sua biblioteca
        </Link>
      </div>
      {overview.loading ? (
        <p role="status" className="text-sm text-muted">
          Carregando suas fontes…
        </p>
      ) : guided ? (
        source === null ? (
          <SourceChoice onPick={setSource} />
        ) : (
          <div className="flex flex-col gap-3">
            <button
              type="button"
              onClick={() => {
                setSource(null);
              }}
              className="w-fit text-sm text-muted underline hover:text-text"
            >
              ← Escolher outra fonte
            </button>
            {source === 'steam' && <SteamConnect />}
            {source === 'playnite' && <PlayniteImport />}
            {source === 'csv' && <ZeradosImport />}
          </div>
        )
      ) : overview.hasAccounts ? (
        <SourceHub />
      ) : (
        <ImportSources />
      )}
      {children}
    </div>
  );
}
