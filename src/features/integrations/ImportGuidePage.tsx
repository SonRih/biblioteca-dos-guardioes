import { Link } from 'react-router';

import { Card } from '../../shared/ui/Card';
import { PLAYNITE_SCRIPT } from './ImportSources';

function Shot({ file, alt }: { file: string; alt: string }) {
  return (
    <figure className="mt-3">
      <img
        src={`/ajuda/${file}`}
        alt={alt}
        loading="lazy"
        className="w-full max-w-2xl rounded-lg border border-border"
      />
      <figcaption className="mt-1 text-xs text-muted">{alt}</figcaption>
    </figure>
  );
}

/**
 * "Como importar sua biblioteca" (Fase 13E): passo a passo para quem está começando, com capturas
 * do próprio app. Fica ligada ao onboarding, à tela Importar e à ajuda. Nada aqui importa sozinho;
 * as fontes só sugerem e você decide o que entra (ADR-061).
 */
export function ImportGuidePage() {
  return (
    <section aria-labelledby="titulo-guia-importar" className="flex max-w-3xl flex-col gap-6">
      <div>
        <h1 id="titulo-guia-importar" className="font-display text-3xl">
          Como importar sua biblioteca
        </h1>
        <p className="mt-2 text-muted">
          Você não precisa digitar jogo por jogo. Escolha de onde vêm os seus jogos. Em todos os
          caminhos, nada vira “concluído” sozinho, nada dá XP e você revisa só o que for duvidoso.
        </p>
        <p className="mt-2 text-sm">
          <Link to="/configuracoes/importar" className="text-accent hover:underline">
            Ir para a tela Importar
          </Link>
        </p>
      </div>

      <Card className="flex flex-col gap-2">
        <h2 className="font-display text-xl">1. Steam (o mais fácil)</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>
            Na Steam, abra o seu perfil e deixe os <strong>“Detalhes de jogos”</strong> como Público
            (Editar perfil → Configurações de privacidade). Depois de importar, pode voltar a
            privado.
          </li>
          <li>Copie o endereço do perfil (a barra do navegador ou “Copiar URL da página”).</li>
          <li>
            Em Importar, escolha <strong>Steam</strong>, cole o link e clique em Conectar e ler.
          </li>
          <li>
            O app procura cada jogo no IGDB sozinho. Os que ele reconhece com certeza entram de uma
            vez; só os duvidosos esperam a sua revisão.
          </li>
        </ol>
        <p className="text-sm text-muted">
          Você nunca informa a senha da Steam. Jogos comprados depois aparecem ao sincronizar de
          novo.
        </p>
        <Shot file="importar-escolher.png" alt="Tela Importar: escolha a fonte dos seus jogos" />
      </Card>

      <Card className="flex flex-col gap-2">
        <h2 className="font-display text-xl">2. Playnite (GOG, Epic e outras lojas)</h2>
        <ol className="list-decimal space-y-1 pl-5 text-sm">
          <li>
            No Playnite (modo Desktop), abra o menu → <strong>Extensões</strong> →{' '}
            <strong>Interactive SDK PowerShell</strong>.
          </li>
          <li>Cole o script abaixo e pressione Enter.</li>
          <li>
            Será criado o arquivo <code>playnite-biblioteca.json</code> na Área de Trabalho.
          </li>
          <li>Em Importar, escolha Playnite e selecione esse arquivo.</li>
        </ol>
        <pre className="overflow-x-auto rounded-md bg-background p-3 text-xs">
          {PLAYNITE_SCRIPT}
        </pre>
        <p className="text-sm text-muted">
          O arquivo é lido no seu navegador e descartado: só os dados dos jogos vão para a sua
          conta.
        </p>
      </Card>

      <Card className="flex flex-col gap-2">
        <h2 className="font-display text-xl">3. Planilha de jogos zerados</h2>
        <p className="text-sm">
          Se você já mantém uma lista do que terminou (Excel, Google Planilhas, um CSV), envie o
          arquivo em Importar → Planilha. O app mostra uma prévia, aponta o que não entendeu e só
          grava depois da sua confirmação. Dá para desfazer a última importação.
        </p>
        <Shot file="importar-revisao.png" alt="Revisão: só o que precisa da sua decisão" />
      </Card>

      <Card className="flex flex-col gap-2">
        <h2 className="font-display text-xl">4. Jogos de fora</h2>
        <p className="text-sm">
          Console, jogo emprestado, jogo de outra época: cadastre à mão em{' '}
          <Link to="/biblioteca/adicionar" className="text-accent hover:underline">
            Adicionar jogo
          </Link>
          . Se o jogo não existir no catálogo, dá para criar um cadastro manual.
        </p>
      </Card>

      <Card className="flex flex-col gap-2">
        <h2 className="font-display text-xl">Depois de importar</h2>
        <ul className="list-disc space-y-1 pl-5 text-sm">
          <li>
            Os jogos entram como <strong>“Na fila”</strong> (ou o status que você escolher). Você
            muda cada um quando quiser.
          </li>
          <li>
            Na Biblioteca, um aviso mostra quantos jogos esperam a sua revisão. Revise no seu ritmo.
          </li>
          <li>Errou? A última importação pode ser desfeita em Importar.</li>
        </ul>
      </Card>
    </section>
  );
}
