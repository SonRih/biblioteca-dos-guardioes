import type { ReactNode } from 'react';

import { SiteLayout } from './SiteLayout';

function DraftNotice() {
  return (
    <p
      role="note"
      className="rounded-md border border-accent/50 bg-accent/10 px-4 py-3 text-sm text-accent"
    >
      <strong>RASCUNHO.</strong> Este texto ainda não foi revisado juridicamente e não vale como
      versão final. Ele será revisado antes de a Biblioteca abrir para outras pessoas.
    </p>
  );
}

function LegalDocument({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SiteLayout>
      <article className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-12 [&_h2]:mt-4 [&_h2]:font-display [&_h2]:text-2xl [&_li]:ml-5 [&_li]:list-disc [&_p]:text-muted [&_ul]:text-muted">
        <h1 className="font-display text-4xl">{title}</h1>
        <DraftNotice />
        {children}
      </article>
    </SiteLayout>
  );
}

export function TermsPage() {
  return (
    <LegalDocument title="Termos de uso">
      <h2>O serviço</h2>
      <p>
        A Biblioteca dos Guardiões é uma ferramenta pessoal para registrar e analisar sua jornada em
        jogos. Ela está em construção: funcionalidades podem mudar, e algumas aparecem como "em
        breve".
      </p>
      <h2>Sua conta</h2>
      <ul>
        <li>Você é responsável pela sua senha e pelo que registra na sua conta.</li>
        <li>Nomes de usuário que imitem a equipe ou o sistema não são permitidos.</li>
        <li>Você pode excluir sua conta a qualquer momento nas Configurações.</li>
      </ul>
      <h2>Seu conteúdo</h2>
      <p>
        O que você registra (jogos, notas, momentos, imagens) é seu. Você escolhe quem pode ver cada
        coisa; por padrão, tudo é privado. Não envie imagens de que você não tenha o direito de uso.
      </p>
      <h2>Uso aceitável</h2>
      <ul>
        <li>Não tente acessar dados de outras pessoas nem burlar limites de segurança.</li>
        <li>Não use o serviço para spam, assédio ou conteúdo ilegal.</li>
      </ul>
      <h2>Sem garantias</h2>
      <p>
        O serviço é oferecido como está, durante o desenvolvimento. Recomendamos exportar seus dados
        de tempos em tempos.
      </p>
    </LegalDocument>
  );
}

export function PrivacyPage() {
  return (
    <LegalDocument title="Política de privacidade">
      <h2>O que guardamos</h2>
      <ul>
        <li>Conta: e-mail, nome de usuário, nome de exibição, foto de perfil e bio.</li>
        <li>Configurações: fuso horário, visibilidades e preferências.</li>
        <li>
          Sua jornada: jogos, status, sessões, conclusões, momentos, capturas e notas que você
          registra.
        </li>
        <li>Registros técnicos de login necessários para manter a conta segura.</li>
      </ul>
      <h2>Para que usamos</h2>
      <p>
        Só para fazer o serviço funcionar para você: mostrar sua biblioteca, calcular suas
        estatísticas e exibir o que você decidiu compartilhar. Não vendemos dados e não exibimos
        anúncios.
      </p>
      <h2>Quem vê</h2>
      <p>
        Tudo começa privado. Você escolhe o que fica visível para amigos ou para todos, e vale
        sempre a opção mais restritiva. Seu nome de usuário, nome de exibição e foto aparecem para
        quem tem conta, para permitir encontrar amigos.
      </p>
      <h2>Seus direitos</h2>
      <ul>
        <li>
          <strong>Exportar:</strong> baixe todos os seus dados (JSON e planilhas CSV) nas
          Configurações. O arquivo fica disponível por pouco tempo e é apagado em 24 horas.
        </li>
        <li>
          <strong>Lixeira:</strong> o que você apaga pode ser restaurado por 30 dias; depois, é
          apagado de vez, inclusive as imagens.
        </li>
        <li>
          <strong>Excluir a conta:</strong> apaga a conta, os dados e as imagens. Guardamos apenas o
          registro de que o pedido foi atendido, sem conteúdo pessoal.
        </li>
        <li>
          Cópias de segurança podem manter dados até expirarem, conforme o prazo do provedor de
          infraestrutura.
        </li>
      </ul>
      <h2>Dados importados (Steam, Playnite, planilhas)</h2>
      <p>
        Só importamos o que você pede. Da Steam lemos, pela API oficial, a lista de jogos da conta
        que você informa, com o tempo de jogo e a última vez jogada; não pedimos a sua senha da
        Steam. Do Playnite e das planilhas, lemos o arquivo no seu navegador e guardamos só os dados
        dos jogos. Esses dados ficam privados, no mesmo provedor da sua conta, e você pode apagar a
        conexão e os dados ainda não importados em Configurações. Jogos que você aceitou entrar na
        biblioteca seguem as regras da sua jornada (exportação, lixeira e exclusão da conta).
      </p>
      <h2>Provedores</h2>
      <p>
        Usamos Supabase (banco de dados, autenticação e arquivos), Vercel (hospedagem do site), IGDB
        (informações de jogos) e a Steam Web API (somente quando você conecta a sua conta Steam). Se
        você entrar com Google, recebemos dele apenas seu e-mail e a confirmação de identidade.
      </p>
      <h2>Contato</h2>
      <p>O canal de contato será definido antes da abertura para outras pessoas.</p>
    </LegalDocument>
  );
}
