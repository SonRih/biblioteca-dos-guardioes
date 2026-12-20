import type { ReactNode } from 'react';

import { SiteLayout } from './SiteLayout';

/** Responsável e contato do projeto (Fase 14.3E). */
const LEGAL_OWNER = 'Richard Souza';
const LEGAL_CONTACT = 'bibliotecadosguardioes@gmail.com';
/** Data da versão dos textos (Fase 14.3E). */
const LEGAL_VERSION = '19 de dezembro de 2026';

function Contact() {
  return (
    <a href={`mailto:${LEGAL_CONTACT}`} className="text-accent underline-offset-2 hover:underline">
      {LEGAL_CONTACT}
    </a>
  );
}

function LegalDocument({ title, children }: { title: string; children: ReactNode }) {
  return (
    <SiteLayout>
      <article className="mx-auto flex max-w-3xl flex-col gap-6 px-4 py-12 [&_h2]:mt-4 [&_h2]:font-display [&_h2]:text-2xl [&_li]:ml-5 [&_li]:list-disc [&_p]:text-muted [&_ul]:text-muted">
        <h1 className="font-display text-4xl">{title}</h1>
        <p className="text-sm">Versão de {LEGAL_VERSION}.</p>
        {children}
      </article>
    </SiteLayout>
  );
}

export function TermsPage() {
  return (
    <LegalDocument title="Termos de uso">
      <h2>O que é</h2>
      <p>
        A Biblioteca dos Guardiões é um projeto pessoal de {LEGAL_OWNER}: uma ferramenta para
        registrar e analisar a sua jornada em jogos (biblioteca, sessões, conclusões, momentos e
        estatísticas). Ela está em construção, e funcionalidades podem mudar.
      </p>
      <h2>Quem pode usar</h2>
      <ul>
        <li>
          Você precisa ter <strong>16 anos ou mais</strong> para criar uma conta.
        </li>
        <li>Você é responsável pela sua senha e pelo que registra na sua conta.</li>
        <li>Nomes de usuário que imitem a equipe ou o sistema não são permitidos.</li>
      </ul>
      <h2>Seu conteúdo é seu</h2>
      <p>
        O que você registra (jogos, notas, momentos, imagens, nomes de companheiros) continua sendo
        seu. Tudo começa privado, e você escolhe o que fica visível para amigos ou para todos. Não
        envie imagens que você não tenha o direito de usar.
      </p>
      <h2>Uso aceitável</h2>
      <ul>
        <li>Não tente acessar dados de outras pessoas nem burlar limites de segurança.</li>
        <li>Não use o serviço para spam, assédio ou conteúdo ilegal.</li>
      </ul>
      <h2>Integrações</h2>
      <p>
        Steam, IGDB e as outras fontes só são consultadas quando você pede (conectar, sincronizar,
        procurar um jogo). Elas apenas <strong>sugerem</strong>: o status, as conclusões e as notas
        são sempre declarados por você.
      </p>
      <h2>Sem garantias e sem custo</h2>
      <p>
        O serviço é gratuito e oferecido como está, sem garantia de funcionamento contínuo. Faça a
        exportação dos seus dados de tempos em tempos (Configurações → Seus dados).
      </p>
      <h2>Saída</h2>
      <p>
        Você pode excluir a sua conta a qualquer momento em Configurações. Mudanças nestes termos
        aparecem nesta página, com a data da versão.
      </p>
      <h2>Contato</h2>
      <p>
        Dúvidas ou pedidos: <Contact />.
      </p>
    </LegalDocument>
  );
}

export function PrivacyPage() {
  return (
    <LegalDocument title="Política de privacidade">
      <p>
        Responsável pelos dados: <strong>{LEGAL_OWNER}</strong>, que mantém a Biblioteca dos
        Guardiões como projeto pessoal. Contato: <Contact />.
      </p>
      <h2>O que guardamos</h2>
      <ul>
        <li>Conta: e-mail, nome de usuário, nome de exibição, foto de perfil e bio.</li>
        <li>Configurações: fuso horário, visibilidades e preferências.</li>
        <li>
          Sua jornada: jogos, status, sessões, conclusões (com data, nota, dificuldade e tempo para
          zerar), momentos, capturas, observações, compras, lista de desejos e coleções.
        </li>
        <li>
          Companheiros: os nomes que você digita de quem jogou com você. Ficam só com você; um amigo
          do app só aparece numa conclusão depois de aceitar o convite.
        </li>
        <li>Social: amizades, reações, comentários e o que você decidiu compartilhar.</li>
        <li>
          Registros técnicos: os de login, para manter a conta segura, e um contador de uso das
          buscas por até 1 dia, contra abuso.
        </li>
      </ul>
      <h2>Para que usamos</h2>
      <p>
        Só para o serviço funcionar para você: mostrar sua biblioteca, calcular suas estatísticas e
        exibir o que você decidiu compartilhar. <strong>Nada é vendido</strong> e nada é
        compartilhado para publicidade. Não há anúncios, cookies de publicidade nem ferramentas de
        rastreamento.
      </p>
      <h2>Quem vê</h2>
      <p>
        Tudo começa privado. Você escolhe o que fica visível para amigos ou para todos, e vale
        sempre a opção mais restritiva. Seu nome de usuário, nome de exibição e foto aparecem para
        quem tem conta, para permitir encontrar amigos.
      </p>
      <h2>Integrações, só a seu pedido</h2>
      <ul>
        <li>
          <strong>Steam:</strong> quando você conecta, lemos pela API oficial a lista de jogos da
          conta que você informar, com o tempo de jogo, a última vez jogada, o nível e a idade da
          conta. Nunca pedimos a sua senha da Steam. Você pode desconectar e apagar o que ainda não
          foi importado.
        </li>
        <li>
          <strong>IGDB:</strong> quando você procura um jogo, buscamos capa, gêneros e ano. Enviamos
          só o nome do jogo procurado, nunca dados seus.
        </li>
        <li>
          <strong>Preços:</strong> o app consulta preços públicos dos jogos (loja da Steam e, quando
          disponível, IsThereAnyDeal) usando só o identificador do jogo.
        </li>
        <li>
          <strong>Playnite e planilhas:</strong> o arquivo é lido no seu navegador; guardamos só os
          dados dos jogos que você confirmar.
        </li>
      </ul>
      <h2>No seu navegador</h2>
      <p>
        Para funcionar sem internet, o app guarda no seu navegador a sua sessão, uma cópia dos seus
        dados e as alterações ainda não enviadas.
      </p>
      <h2>Seus direitos</h2>
      <ul>
        <li>
          <strong>Exportar:</strong> baixe todos os seus dados (JSON e planilhas CSV) em
          Configurações → Seus dados. O arquivo é apagado em 24 horas.
        </li>
        <li>
          <strong>Corrigir:</strong> quase tudo se edita na própria tela; o que não der, peça pelo
          e-mail de contato.
        </li>
        <li>
          <strong>Lixeira:</strong> o que você apaga pode ser restaurado por 30 dias; depois, é
          apagado de vez, inclusive as imagens.
        </li>
        <li>
          <strong>Excluir a conta:</strong> em Configurações. Apaga a conta, os dados e as imagens.
          Guardamos só o registro de que o pedido foi atendido, sem conteúdo pessoal. Cópias de
          segurança do provedor expiram no prazo dele.
        </li>
      </ul>
      <h2>Onde os dados ficam</h2>
      <p>
        Usamos Supabase (banco de dados, autenticação e arquivos) e Vercel (hospedagem do site). Se
        você entrar com Google, recebemos dele só o seu e-mail e a confirmação de identidade.
      </p>
      <h2>Contato</h2>
      <p>
        Pedidos sobre os seus dados, dúvidas ou problemas: <Contact />. Mudanças nesta política
        aparecem nesta página, com a data da versão.
      </p>
    </LegalDocument>
  );
}
