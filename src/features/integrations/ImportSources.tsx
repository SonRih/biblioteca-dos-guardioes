import { useState, type ChangeEvent } from 'react';

import {
  PLAYNITE_MAX_BYTES,
  STAGE_BATCH_SIZE,
  parsePlaynite,
  type PlayniteParseResult,
} from '../../domain/integrations/playnite';
import { Button } from '../../shared/ui/Button';
import { Card } from '../../shared/ui/Card';
import { FormError } from '../../shared/ui/FormError';
import { useIntegrationActions } from './integration-queries';
import { SteamConnect } from './SteamConnect';
import { ZeradosImport } from './ZeradosImport';

/** Passo a passo oficial do Playnite (script do próprio Playnite; doc 08, ADR-062). */
export const PLAYNITE_SCRIPT = `$games = $PlayniteApi.Database.Games | ForEach-Object {
  [pscustomobject]@{
    id = $_.Id.ToString()
    name = $_.Name
    source = if ($_.Source) { $_.Source.Name } else { $null }
    plugin = $_.PluginId.ToString()
    gameId = $_.GameId
    platforms = @($_.Platforms | ForEach-Object { $_.Name })
    playtime = [int64]$_.Playtime
    lastActivity = if ($_.LastActivity) { $_.LastActivity.ToUniversalTime().ToString("o") } else { $null }
    completion = if ($_.CompletionStatus) { $_.CompletionStatus.Name } else { $null }
    favorite = [bool]$_.Favorite
    year = if ($_.ReleaseDate) { $_.ReleaseDate.Value.Year } else { $null }
  }
}
ConvertTo-Json -InputObject @($games) -Depth 4 | Set-Content "$env:USERPROFILE\\Desktop\\playnite-biblioteca.json" -Encoding UTF8`;

export function PlayniteImport() {
  const { connect, stage } = useIntegrationActions();
  const [result, setResult] = useState<PlayniteParseResult | null>(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  const onFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setSent(false);
    setError(null);
    setResult(null);
    if (!file) return;
    setFileName(file.name);
    if (file.size > PLAYNITE_MAX_BYTES) {
      setResult({
        entries: [],
        skipped: [],
        fatal: 'O arquivo é grande demais (limite de 8 MB). Gere de novo só com os jogos.',
      });
      return;
    }
    setResult(parsePlaynite(await file.text(), file.size));
  };

  const send = async () => {
    if (!result || result.entries.length === 0) return;
    setBusy(true);
    setError(null);
    try {
      const account = await connect.mutateAsync({
        source: 'PLAYNITE',
        externalId: 'playnite',
        name: 'Playnite',
      });
      for (let start = 0; start < result.entries.length; start += STAGE_BATCH_SIZE) {
        await stage.mutateAsync({
          accountId: account.id,
          entries: result.entries.slice(start, start + STAGE_BATCH_SIZE),
        });
      }
      setSent(true);
      setResult(null);
    } catch {
      setError('Não foi possível enviar agora. O arquivo não foi guardado; tente de novo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="flex flex-col gap-4">
      <h2 className="font-display text-xl">Playnite (GOG, Epic, Steam e outras lojas)</h2>
      <p className="text-sm text-muted">
        O Playnite junta as suas lojas num lugar só. Você gera um arquivo com o script abaixo e
        escolhe esse arquivo aqui. Ele é lido no seu navegador e descartado: só os dados dos jogos
        vão para a sua conta.
      </p>
      <details className="rounded-lg border border-border p-3 text-sm">
        <summary className="cursor-pointer font-medium">Como gerar o arquivo no Playnite</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5 text-muted">
          <li>
            No Playnite (modo Desktop), abra o menu principal → <strong>Extensões</strong> →{' '}
            <strong>Interactive SDK PowerShell</strong>.
          </li>
          <li>Cole o script abaixo e pressione Enter para executar.</li>
          <li>
            Será criado o arquivo <code>playnite-biblioteca.json</code> na sua Área de Trabalho.
          </li>
          <li>Volte aqui e escolha esse arquivo.</li>
        </ol>
        <pre className="mt-3 overflow-x-auto rounded-md bg-background p-3 text-xs">
          {PLAYNITE_SCRIPT}
        </pre>
      </details>
      <label className="flex flex-col gap-1 text-sm">
        Arquivo do Playnite (.json)
        <input
          type="file"
          accept=".json,application/json"
          aria-label="Arquivo do Playnite"
          onChange={(event) => void onFile(event)}
          className="text-sm"
        />
      </label>
      {result?.fatal && <FormError message={result.fatal} />}
      {result && !result.fatal && (
        <div className="flex flex-col gap-2 text-sm">
          <p>
            <strong>{fileName}</strong>: {String(result.entries.length)} jogos prontos para enviar
            {result.skipped.length > 0 ? `, ${String(result.skipped.length)} linhas ignoradas` : ''}
            .
          </p>
          {result.skipped.length > 0 && (
            <ul aria-label="Linhas ignoradas" className="list-disc pl-5 text-muted">
              {result.skipped.slice(0, 5).map((item) => (
                <li key={item.line}>
                  Linha {String(item.line)}: {item.reason}
                </li>
              ))}
              {result.skipped.length > 5 && <li>e mais {String(result.skipped.length - 5)}…</li>}
            </ul>
          )}
          <div>
            <Button loading={busy} onClick={() => void send()}>
              Enviar {String(result.entries.length)} jogos para revisão
            </Button>
          </div>
        </div>
      )}
      <FormError message={error} />
      {sent && (
        <p role="status" className="text-sm text-success">
          Pronto. Os jogos estão abaixo, para você revisar antes de entrar na Biblioteca.
        </p>
      )}
    </Card>
  );
}

/** Fontes disponíveis. Planilha de zerados (12D) e Steam (12E) entram aqui. */
export function ImportSources() {
  return (
    <div className="flex flex-col gap-4">
      <SteamConnect />
      <PlayniteImport />
      <ZeradosImport />
    </div>
  );
}
