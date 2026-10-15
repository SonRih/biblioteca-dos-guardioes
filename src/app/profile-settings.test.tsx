import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import { AccountFailure } from '../domain/account/types';
import { AuthFailure } from '../domain/auth/types';
import { createFakeAccount, makeAccount } from '../features/testing/fake-account';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { renderApp } from './test-utils';

function setup(path: string, account = createFakeAccount()) {
  const { auth } = createFakeAuth(SESSION_A);
  const cropAvatar = vi.fn((file: Blob) =>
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

describe('perfil', () => {
  it('mostra o cartão com avatar de iniciais quando não há foto', async () => {
    setup('/perfil');

    expect(await screen.findByText('@alice')).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: 'Avatar de Alice Guardiã' })[0]).toHaveTextContent(
      'AG',
    );
  });

  it('salva só o que mudou, com contador da bio', async () => {
    const { fake } = setup('/perfil');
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
    const { fake } = setup('/perfil');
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

  it('recusa arquivo de tipo não aceito sem enviar', async () => {
    const { fake } = setup('/perfil');
    const user = userEvent.setup({ applyAccept: false });

    await user.upload(
      await screen.findByLabelText('Escolher foto de perfil'),
      new File(['<svg/>'], 'foto.svg', { type: 'image/svg+xml' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('Use uma imagem JPEG, PNG ou WebP.');
    expect(fake.account.replaceAvatar).not.toHaveBeenCalled();
  });

  it('recorta e envia a foto, depois permite remover', async () => {
    const { fake, cropAvatar } = setup('/perfil');
    const user = userEvent.setup();

    await user.upload(
      await screen.findByLabelText('Escolher foto de perfil'),
      new File(['imagem'], 'foto.png', { type: 'image/png' }),
    );

    expect(await screen.findByText('Foto atualizada.')).toBeInTheDocument();
    expect(cropAvatar).toHaveBeenCalledOnce();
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

  it('recusa foto que continua grande demais depois do recorte', async () => {
    const { fake, cropAvatar } = setup('/perfil');
    cropAvatar.mockResolvedValueOnce(
      new Blob([new Uint8Array(2 * 1024 * 1024 + 1)], { type: 'image/webp' }),
    );
    const user = userEvent.setup();

    await user.upload(
      await screen.findByLabelText('Escolher foto de perfil'),
      new File(['imagem'], 'foto.jpg', { type: 'image/jpeg' }),
    );

    expect(await screen.findByRole('alert')).toHaveTextContent('A imagem é grande demais.');
    expect(fake.account.replaceAvatar).not.toHaveBeenCalled();
  });
});

describe('configurações', () => {
  it('salva as visibilidades escolhidas', async () => {
    const { fake } = setup('/configuracoes');
    const user = userEvent.setup();

    const library = await screen.findByRole('radiogroup', { name: 'Biblioteca' });
    await user.click(within(library).getByRole('radio', { name: 'Amigos' }));
    await user.click(screen.getByRole('button', { name: 'Salvar privacidade' }));

    expect(await screen.findByText('Privacidade salva.')).toBeInTheDocument();
    expect(fake.account.updateSettings).toHaveBeenCalledWith(
      SESSION_A.userId,
      expect.objectContaining({ libraryVisibility: 'FRIENDS', profileVisibility: 'PRIVATE' }),
    );
  });

  it('troca o fuso horário', async () => {
    const { fake } = setup('/configuracoes');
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

  it('pede código quando o login não é recente e conclui a troca de senha com ele', async () => {
    const { auth } = setup('/configuracoes');
    auth.updatePassword.mockRejectedValueOnce(new AuthFailure('reauthentication_needed'));
    const user = userEvent.setup();

    await user.type(await screen.findByLabelText('Nova senha'), 'novaSenha9');
    await user.type(screen.getByLabelText('Confirme a nova senha'), 'novaSenha9');
    await user.click(screen.getByRole('button', { name: 'Trocar senha' }));

    const code = await screen.findByLabelText('Código de verificação');
    expect(auth.requestReauthentication).toHaveBeenCalledOnce();
    await user.type(code, '123456');
    await user.click(screen.getByRole('button', { name: 'Confirmar troca' }));

    expect(await screen.findByText('Senha alterada.')).toBeInTheDocument();
    expect(auth.updatePassword).toHaveBeenLastCalledWith('novaSenha9', '123456');
  });

  it('sai de todos os dispositivos', async () => {
    const { auth, router } = setup('/configuracoes');
    const user = userEvent.setup();

    await user.click(await screen.findByRole('button', { name: 'Sair de todos os dispositivos' }));

    expect(auth.signOut).toHaveBeenCalledWith('global');
    await waitFor(() => {
      expect(router.state.location.pathname).toBe('/entrar');
    });
  });

  it('mostra erro de carregamento da conta', async () => {
    const fake = createFakeAccount(makeAccount());
    fake.account.getAccount.mockRejectedValue(new AccountFailure('network'));
    setup('/configuracoes', fake);

    // Aparece depois da nova tentativa automática do TanStack Query (retry: 1).
    expect(await screen.findByRole('alert', {}, { timeout: 4000 })).toHaveTextContent(
      'Não foi possível falar com o servidor',
    );
  });
});
