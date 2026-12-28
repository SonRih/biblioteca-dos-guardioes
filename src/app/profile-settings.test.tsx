import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { AccountFailure } from '../domain/account/types';
import type { AuthSession } from '../domain/auth/types';
import { AuthFailure } from '../domain/auth/types';
import { createFakeAccount, makeAccount } from '../features/testing/fake-account';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { createFakeProgress } from '../features/testing/fake-progress';
import { renderApp } from './test-utils';

function setup(path: string, account = createFakeAccount(), session: AuthSession = SESSION_A) {
  const { auth } = createFakeAuth(session);
  const cropAvatar = vi.fn<(file: Blob, area?: unknown) => Promise<Blob>>((file) =>
    Promise.resolve(new Blob([file], { type: 'image/webp' })),
  );
  const view = renderApp(
    path,
    createFakeDependencies(
      auth,
      {},
      {
        account: account.account,
        media: { cropAvatar, prepareCapture: () => Promise.reject(new Error('sem uso')) },
      },
    ),
  );
  return { ...view, auth, fake: account, cropAvatar };
}

beforeEach(() => {
  // jsdom não tem URL de objeto: a janela de recorte usa uma para a prévia.
  vi.stubGlobal(
    'URL',
    Object.assign(URL, { createObjectURL: () => 'blob:foto', revokeObjectURL: () => undefined }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** A prévia só libera "Usar esta foto" depois que a imagem carrega e as medidas são conhecidas. */
function loadCropImage(width = 2000, height = 1000) {
  const image = document.querySelector<HTMLImageElement>('[data-testid="crop-area"] img');
  if (!image) {
    throw new Error('janela de recorte não abriu');
  }
  Object.defineProperty(image, 'naturalWidth', { value: width, configurable: true });
  Object.defineProperty(image, 'naturalHeight', { value: height, configurable: true });
  fireEvent.load(image);
}

describe('perfil (página do dono)', () => {
  it('mostra o cabeçalho único com nome, @, título, nível e quanto falta', async () => {
    const account = createFakeAccount(makeAccount());
    account.account.getAccount.mockResolvedValue({
      ...makeAccount(),
      profile: { ...makeAccount().profile, title: 'Guardião Iniciante', banner: 'banner-ember' },
    });
    const { auth } = createFakeAuth(SESSION_A);
    renderApp(
      '/perfil',
      createFakeDependencies(
        auth,
        {},
        {
          account: account.account,
          progress: createFakeProgress({ totalXp: 120, level: 3, levelXp: 100, nextLevelXp: 250 })
            .progress,
        },
      ),
    );

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Alice Guardiã' }),
    ).toBeInTheDocument();
    expect(screen.getByText('@alice')).toBeInTheDocument();
    expect(screen.getByText('Guardião Iniciante')).toBeInTheDocument();
    expect(await screen.findByText('Faltam 130 XP para o nível 4.')).toBeInTheDocument();
    expect(document.querySelector('[data-banner="banner-ember"]')).not.toBeNull();
    expect(screen.getAllByRole('img', { name: 'Avatar de Alice Guardiã' })[0]).toHaveTextContent(
      'AG',
    );
  });

  it('leva à edição em Configurações e ao perfil como os outros veem', async () => {
    setup('/perfil');

    expect(await screen.findByRole('link', { name: 'Editar perfil' })).toHaveAttribute(
      'href',
      '/configuracoes/perfil',
    );
    const preview = screen.getByRole('navigation', { name: 'Ver como' });
    expect(within(preview).getByRole('link', { name: 'Visitante (sem conta)' })).toHaveAttribute(
      'href',
      '/u/alice?como=visitante',
    );
    expect(within(preview).getByRole('link', { name: 'Amigo' })).toHaveAttribute(
      'href',
      '/u/alice?como=amigo',
    );
  });

  it('mostra selos de visibilidade nas partes do perfil', async () => {
    const account = createFakeAccount(makeAccount());
    const settings = { ...makeAccount().settings, statsVisibility: 'PUBLIC' as const };
    account.account.getAccount.mockResolvedValue({ ...makeAccount(), settings });
    setup('/perfil', account);

    const region = await screen.findByRole('region', { name: 'Quem vê cada parte do perfil' });
    expect(within(region).getByText(/^Estatísticas/)).toHaveTextContent('Público');
    expect(within(region).getByText(/^Perfil e bio/)).toHaveTextContent('Só eu');
  });

  it('o menu Perfil abre o perfil, e não as configurações', async () => {
    setup('/biblioteca');
    const link = (await screen.findAllByRole('link', { name: /Alice Guardiã/ }))[0];
    expect(link).toHaveAttribute('href', '/perfil');
  });
});

describe('configurações em seções', () => {
  it('lista as oito seções e cada uma abre na própria rota', async () => {
    const { router } = setup('/configuracoes');
    const nav = await screen.findByRole('navigation', { name: 'Seções de configurações' });
    for (const label of [
      'Minha conta',
      'Meu perfil',
      'Privacidade',
      'Preferências',
      'Comunidade',
      'Importar e conectar',
      'Sincronização',
      'Meus dados',
    ]) {
      expect(within(nav).getByRole('link', { name: new RegExp(`^${label}`) })).toBeInTheDocument();
    }
    await userEvent.setup().click(within(nav).getByRole('link', { name: /^Privacidade/ }));
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/configuracoes/privacidade');
    });
    expect(
      await screen.findByRole('radiogroup', { name: 'Quem vê sua biblioteca?' }),
    ).toBeInTheDocument();
  });

  it('no desktop, /configuracoes vai direto para Conta', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: true,
      media: query,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    const { router } = setup('/configuracoes');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/configuracoes/conta');
    });
  });
});

describe('configurações → perfil', () => {
  it('salva só o que mudou, com contador da bio', async () => {
    const { fake } = setup('/configuracoes/perfil');
    const user = userEvent.setup();

    const name = await screen.findByLabelText('Nome de exibição');
    await user.clear(name);
    await user.type(name, 'Alice');
    await user.type(screen.getByLabelText('Bio'), 'Zero RPGs desde 1998.');

    expect(screen.getByText(/21\/500 caracteres/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Salvar perfil' }));

    expect(await screen.findByText('Perfil salvo.')).toBeInTheDocument();
    expect(fake.account.updateProfile).toHaveBeenCalledWith(SESSION_A.userId, {
      displayName: 'Alice',
      bio: 'Zero RPGs desde 1998.',
    });
  });

  it('mostra no campo o username recusado pelo servidor', async () => {
    const { fake } = setup('/configuracoes/perfil');
    fake.account.updateProfile.mockRejectedValueOnce(new AccountFailure('username_reserved'));
    const user = userEvent.setup();

    const username = await screen.findByLabelText('Nome de usuário');
    await user.clear(username);
    await user.type(username, 'suporte');
    await user.click(screen.getByRole('button', { name: 'Salvar perfil' }));

    expect(
      await screen.findByText('Esse nome de usuário é reservado. Escolha outro.'),
    ).toBeInTheDocument();
  });

  it('recusa arquivo de tipo não aceito sem abrir o recorte nem enviar', async () => {
    const { fake } = setup('/configuracoes/perfil');
    const user = userEvent.setup({ applyAccept: false });

    await user.upload(
      await screen.findByLabelText('Escolher foto de perfil'),
      new File(['<svg/>'], 'foto.svg', { type: 'image/svg+xml' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Use uma imagem JPEG, PNG ou WebP.');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(fake.account.replaceAvatar).not.toHaveBeenCalled();
  });

  it('abre o recorte, envia só a imagem final com a região escolhida, e permite remover', async () => {
    const { fake, cropAvatar } = setup('/configuracoes/perfil');
    const user = userEvent.setup();

    await user.upload(
      await screen.findByLabelText('Escolher foto de perfil'),
      new File(['imagem'], 'foto.png', { type: 'image/png' }),
    );
    await screen.findByRole('dialog', { name: 'Ajustar a foto' });
    expect(fake.account.replaceAvatar).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Usar esta foto' })).toBeDisabled();

    loadCropImage(2000, 1000);
    await user.click(screen.getByRole('button', { name: 'Usar esta foto' }));

    expect(await screen.findByText('Foto atualizada.')).toBeInTheDocument();
    expect(cropAvatar).toHaveBeenCalledOnce();
    // Sem arrastar nem zoom: o quadrado central de 1000 px.
    expect(cropAvatar.mock.calls[0]?.[1]).toEqual({ x: 500, y: 0, side: 1000 });
    expect(fake.account.replaceAvatar).toHaveBeenCalledWith(
      SESSION_A.userId,
      expect.any(Blob),
      null,
    );
    expect(await screen.findAllByRole('img', { name: 'Foto de Alice Guardiã' })).not.toHaveLength(
      0,
    );

    await user.click(screen.getByRole('button', { name: 'Remover foto' }));
    expect(await screen.findByText('Foto removida.')).toBeInTheDocument();
  });

  it('o recorte funciona pelo teclado: setas movem e + amplia', async () => {
    const { cropAvatar } = setup('/configuracoes/perfil');
    const user = userEvent.setup();

    await user.upload(
      await screen.findByLabelText('Escolher foto de perfil'),
      new File(['imagem'], 'foto.png', { type: 'image/png' }),
    );
    await screen.findByRole('dialog', { name: 'Ajustar a foto' });
    loadCropImage(2000, 1000);

    const area = screen.getByRole('group', { name: /Enquadramento da foto/ });
    area.focus();
    await user.keyboard('{ArrowRight}{+}{+}');
    await user.click(screen.getByRole('button', { name: 'Usar esta foto' }));

    await waitFor(() => {
      expect(cropAvatar).toHaveBeenCalledOnce();
    });
    const chosen = cropAvatar.mock.calls[0]?.[1] as { x: number; y: number; side: number };
    // Zoom 1,5×: a região encolhe de 1000 para ~667 px.
    expect(chosen.side).toBeCloseTo(666.7, 0);
    expect(chosen.x).toBeGreaterThanOrEqual(0);
    expect(chosen.x + chosen.side).toBeLessThanOrEqual(2000);
  });

  it('cancelar o recorte não envia nada', async () => {
    const { fake, cropAvatar } = setup('/configuracoes/perfil');
    const user = userEvent.setup();

    await user.upload(
      await screen.findByLabelText('Escolher foto de perfil'),
      new File(['imagem'], 'foto.png', { type: 'image/png' }),
    );
    await screen.findByRole('dialog', { name: 'Ajustar a foto' });
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(cropAvatar).not.toHaveBeenCalled();
    expect(fake.account.replaceAvatar).not.toHaveBeenCalled();
  });

  it('recusa foto que continua grande demais depois do recorte', async () => {
    const { fake, cropAvatar } = setup('/configuracoes/perfil');
    cropAvatar.mockResolvedValueOnce(
      new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: 'image/webp' }),
    );
    const user = userEvent.setup();

    await user.upload(
      await screen.findByLabelText('Escolher foto de perfil'),
      new File(['imagem'], 'foto.jpg', { type: 'image/jpeg' }),
    );
    await screen.findByRole('dialog', { name: 'Ajustar a foto' });
    loadCropImage();
    await user.click(screen.getByRole('button', { name: 'Usar esta foto' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('A imagem é grande demais.');
    expect(fake.account.replaceAvatar).not.toHaveBeenCalled();
  });
});

describe('configurações → privacidade e preferências', () => {
  it('salva as visibilidades escolhidas', async () => {
    const { fake } = setup('/configuracoes/privacidade');
    const user = userEvent.setup();

    const library = await screen.findByRole('radiogroup', { name: 'Quem vê sua biblioteca?' });
    await user.click(within(library).getByRole('radio', { name: 'Amigos' }));
    await user.click(screen.getByRole('button', { name: 'Salvar privacidade' }));

    expect(await screen.findByText('Privacidade salva.')).toBeInTheDocument();
    expect(fake.account.updateSettings).toHaveBeenCalledWith(
      SESSION_A.userId,
      expect.objectContaining({ libraryVisibility: 'FRIENDS', profileVisibility: 'PRIVATE' }),
    );
  });

  it('troca o fuso horário', async () => {
    const { fake } = setup('/configuracoes/preferencias');
    const user = userEvent.setup();

    const select = await screen.findByRole('combobox', { name: 'Fuso horário' });
    expect(screen.getByRole('button', { name: 'Salvar fuso' })).toBeDisabled();
    await user.selectOptions(select, 'Asia/Tokyo');
    await user.click(screen.getByRole('button', { name: 'Salvar fuso' }));

    expect(await screen.findByText('Fuso horário salvo.')).toBeInTheDocument();
    expect(fake.account.updateSettings).toHaveBeenCalledWith(SESSION_A.userId, {
      timezone: 'Asia/Tokyo',
    });
  });

  it('mostra erro de carregamento da conta', async () => {
    const fake = createFakeAccount(makeAccount());
    fake.account.getAccount.mockRejectedValue(new AccountFailure('network'));
    setup('/configuracoes/privacidade', fake);

    // Aparece depois da nova tentativa automática do TanStack Query (retry: 1).
    expect(await screen.findByRole('alert', {}, { timeout: 4000 })).toHaveTextContent(
      'Não foi possível falar com o servidor',
    );
  });
});

describe('configurações → conta', () => {
  async function fillChange(user: ReturnType<typeof userEvent.setup>, values: string[]) {
    await user.type(await screen.findByLabelText('Senha atual'), values[0] ?? '');
    await user.type(screen.getByLabelText('Nova senha'), values[1] ?? '');
    await user.type(screen.getByLabelText('Confirme a nova senha'), values[2] ?? '');
  }

  it('mostra o e-mail da conta', async () => {
    setup('/configuracoes/conta');
    expect(await screen.findByText('alice@teste.local')).toBeInTheDocument();
  });

  it('troca a senha pedindo a senha atual', async () => {
    const { auth } = setup('/configuracoes/conta');
    const user = userEvent.setup();

    await fillChange(user, ['senhaAtual1', 'novaSenha9', 'novaSenha9']);
    await user.click(screen.getByRole('button', { name: 'Trocar senha' }));

    expect(await screen.findByText('Senha alterada.')).toBeInTheDocument();
    expect(auth.changePassword).toHaveBeenCalledWith('senhaAtual1', 'novaSenha9');
    expect(screen.getByLabelText('Senha atual')).toHaveValue('');
  });

  it('exige a senha atual', async () => {
    const { auth } = setup('/configuracoes/conta');
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Nova senha'), 'novaSenha9');
    await user.type(screen.getByLabelText('Confirme a nova senha'), 'novaSenha9');
    await user.click(screen.getByRole('button', { name: 'Trocar senha' }));

    expect(await screen.findByText('Informe sua senha atual.')).toBeInTheDocument();
    expect(auth.changePassword).not.toHaveBeenCalled();
  });

  it('diz "senha atual incorreta", sem tratar como login inválido', async () => {
    const { auth } = setup('/configuracoes/conta');
    auth.changePassword.mockRejectedValueOnce(new AuthFailure('invalid_credentials'));
    const user = userEvent.setup();

    await fillChange(user, ['erradaaa1', 'novaSenha9', 'novaSenha9']);
    await user.click(screen.getByRole('button', { name: 'Trocar senha' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('A senha atual está incorreta.');
    expect(screen.queryByText('Senha alterada.')).not.toBeInTheDocument();
  });

  it('recusa nova senha igual à atual, fraca ou sem confirmação', async () => {
    const { auth } = setup('/configuracoes/conta');
    const user = userEvent.setup();

    await fillChange(user, ['mesmaSenha1', 'mesmaSenha1', 'mesmaSenha1']);
    await user.click(screen.getByRole('button', { name: 'Trocar senha' }));
    expect(
      await screen.findByText('A nova senha precisa ser diferente da atual.'),
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Nova senha'));
    await user.type(screen.getByLabelText('Nova senha'), 'curta');
    await user.click(screen.getByRole('button', { name: 'Trocar senha' }));
    expect(
      await screen.findByText('A senha precisa de pelo menos 8 caracteres.'),
    ).toBeInTheDocument();

    await user.clear(screen.getByLabelText('Nova senha'));
    await user.type(screen.getByLabelText('Nova senha'), 'novaSenha9');
    await user.click(screen.getByRole('button', { name: 'Trocar senha' }));
    expect(await screen.findByText('As senhas não conferem.')).toBeInTheDocument();
    expect(auth.changePassword).not.toHaveBeenCalled();
  });

  it('conta só com Google: "Criar uma senha" com código enviado ao e-mail', async () => {
    const { auth } = setup('/configuracoes/conta', createFakeAccount(), {
      ...SESSION_A,
      providers: ['google'],
    });
    const user = userEvent.setup();

    expect(await screen.findByRole('heading', { name: 'Criar uma senha' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Senha atual')).not.toBeInTheDocument();

    await user.type(screen.getByLabelText('Nova senha'), 'novaSenha9');
    await user.type(screen.getByLabelText('Confirme a nova senha'), 'novaSenha9');
    await user.click(screen.getByRole('button', { name: 'Enviar código e criar senha' }));

    const code = await screen.findByLabelText('Código de verificação');
    expect(auth.requestReauthentication).toHaveBeenCalledOnce();
    expect(auth.updatePassword).not.toHaveBeenCalled();
    await user.type(code, '123456');
    await user.click(screen.getByRole('button', { name: 'Confirmar e criar senha' }));

    expect(await screen.findByText('Senha criada.')).toBeInTheDocument();
    expect(auth.updatePassword).toHaveBeenCalledWith('novaSenha9', '123456');
  });
});

describe('sair com confirmação', () => {
  it('"Sair deste aparelho" encerra só a sessão local', async () => {
    const { auth, router } = setup('/configuracoes/conta');
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sair…' }));
    const dialog = await screen.findByRole('dialog', { name: 'Sair da conta?' });
    await user.click(within(dialog).getByRole('button', { name: 'Sair deste aparelho' }));

    expect(auth.signOut).toHaveBeenCalledWith('local');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/entrar');
    });
  });

  it('"Sair de todos os aparelhos" usa o escopo global', async () => {
    const { auth, router } = setup('/configuracoes/conta');
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sair…' }));
    await user.click(await screen.findByRole('button', { name: 'Sair de todos os aparelhos' }));

    expect(auth.signOut).toHaveBeenCalledWith('global');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/entrar');
    });
  });

  it('Cancelar não sai', async () => {
    const { auth } = setup('/configuracoes/conta');
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sair…' }));
    await user.click(await screen.findByRole('button', { name: 'Cancelar' }));

    expect(auth.signOut).not.toHaveBeenCalled();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('o "Sair" do cabeçalho também pede confirmação', async () => {
    const { auth } = setup('/biblioteca');
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sair' }));
    expect(auth.signOut).not.toHaveBeenCalled();
    expect(await screen.findByRole('dialog', { name: 'Sair da conta?' })).toBeInTheDocument();
  });
});
