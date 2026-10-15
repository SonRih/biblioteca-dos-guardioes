import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';

import type { CaptureUpload, Journey } from '../domain/journey/types';
import type { LibraryItem } from '../domain/library/library';
import { UUID_V7 } from '../shared/id';
import { createFakeAuth, createFakeDependencies, SESSION_A } from '../features/testing/fake-auth';
import { completion, createFakeJourney } from '../features/testing/fake-journey';
import { createFakeLibrary, libraryItem } from '../features/testing/fake-library';
import { renderApp } from './test-utils';

const CS2 = libraryItem({
  userGameId: 'ug-cs2',
  title: 'Counter-Strike 2',
  status: 'PLAYING',
  trackingMode: 'OPEN_ENDED',
});
const ALAN = libraryItem({
  userGameId: 'ug-alan',
  title: 'Alan Wake',
  status: 'COMPLETED',
  completionCount: 1,
});

const ALAN_JOURNEY: Partial<Journey> = {
  completions: [
    completion({ id: 'c-alan', completedOn: { date: '2015-01-01', precision: 'YEAR' } }),
  ],
  captures: [
    {
      id: 'cap-1',
      caption: 'O farol',
      takenOn: { date: '2015-01-01', precision: 'YEAR' },
      completionId: 'c-alan',
      momentId: null,
      visibility: 'PRIVATE',
      width: 1920,
      height: 1080,
      url: 'blob:original-cap-1',
      thumbUrl: 'blob:thumb-cap-1',
      createdAt: '2026-10-01T12:00:00Z',
    },
    {
      id: 'cap-2',
      caption: null,
      takenOn: { date: null, precision: 'UNKNOWN' },
      completionId: null,
      momentId: null,
      visibility: 'PRIVATE',
      width: 1280,
      height: 720,
      url: 'blob:original-cap-2',
      thumbUrl: 'blob:thumb-cap-2',
      createdAt: '2026-10-02T12:00:00Z',
    },
  ],
};

function setup(
  path: string,
  items: LibraryItem[] = [CS2, ALAN],
  journeys: Record<string, Partial<Journey>> = { 'ug-alan': ALAN_JOURNEY },
  prepareCapture?: (file: Blob) => Promise<CaptureUpload>,
) {
  const { auth } = createFakeAuth(SESSION_A);
  const library = createFakeLibrary([], items);
  const journey = createFakeJourney(journeys);
  const base = createFakeDependencies(
    auth,
    {},
    { library: library.library, journey: journey.journey },
  );
  const prepare = vi.fn(prepareCapture ?? ((file: Blob) => base.media.prepareCapture(file)));
  const view = renderApp(path, { ...base, media: { ...base.media, prepareCapture: prepare } });
  return { ...view, journey, prepare, user: userEvent.setup() };
}

describe('momentos e marcos', () => {
  it('em jogo contínuo, o marco é o tipo sugerido e aparece em destaque', async () => {
    const { user, journey } = setup('/biblioteca/jogo/ug-cs2?aba=jornada');
    await user.click(await screen.findByRole('button', { name: 'Registrar marco ou momento' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar momento' });
    expect(within(dialog).getByRole('radio', { name: 'Marco' })).toBeChecked();

    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(await within(dialog).findByText('Escreva um título ou um texto.')).toBeVisible();

    await user.type(within(dialog).getByLabelText('Título'), 'Cheguei ao Diamante');
    await user.click(within(dialog).getByRole('radio', { name: 'Mês' }));
    await user.selectOptions(within(dialog).getByRole('combobox', { name: 'Mês' }), '9');
    const year = within(dialog).getByRole('textbox', { name: 'Ano' });
    await user.clear(year);
    await user.type(year, '2026');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));

    expect(journey.journey.saveMoment).toHaveBeenCalledWith(
      'ug-cs2',
      expect.stringMatching(UUID_V7),
      {
        type: 'MILESTONE',
        title: 'Cheguei ao Diamante',
        body: null,
        occurredOn: { date: '2026-09-01', precision: 'MONTH' },
        completionId: null,
        visibility: null,
      },
      true,
    );
    expect(await screen.findByText('Marco: Cheguei ao Diamante')).toBeInTheDocument();
    expect(screen.getByText('Marco registrado.')).toBeInTheDocument();
  });

  it('liga o momento a uma conclusão e apaga com "Desfazer"', async () => {
    const { user, journey } = setup('/biblioteca/jogo/ug-alan?aba=jornada');
    await user.click(await screen.findByRole('button', { name: 'Registrar momento' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar momento' });
    await user.type(within(dialog).getByLabelText('Título'), 'O farol');
    await user.selectOptions(
      within(dialog).getByLabelText('Faz parte de uma conclusão? (opcional)'),
      'c-alan',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(journey.journey.saveMoment).toHaveBeenCalledWith(
      'ug-alan',
      expect.any(String),
      expect.objectContaining({ type: 'MOMENT', completionId: 'c-alan' }),
      true,
    );

    await user.click(await screen.findByRole('button', { name: 'Apagar momento O farol' }));
    expect(journey.journey.trashMoment).toHaveBeenCalled();
    expect(await screen.findByText('Momento apagado.')).toBeInTheDocument();
  });
});

describe('capturas', () => {
  const png = (size = 1000) => new File([new Uint8Array(size)], 'print.png', { type: 'image/png' });

  it('recusa tipo e tamanho fora do limite, sem enviar', async () => {
    const { user, journey, prepare } = setup(
      '/biblioteca/jogo/ug-alan?aba=capturas',
      undefined,
      undefined,
      (file) =>
        Promise.resolve({
          image: file,
          mimeType: 'image/png',
          width: 10,
          height: 10,
          thumbnail: null,
        }),
    );
    const input = await screen.findByLabelText('Enviar captura');
    await user.upload(input, png(10 * 1024 * 1024 + 1));
    expect(
      await screen.findByText('A imagem passa de 10 MB. Reduza e tente de novo.'),
    ).toBeVisible();

    // O seletor filtra pelo accept; aqui simula um arquivo que escapou do filtro.
    fireEvent.change(input, {
      target: { files: [new File(['gif'], 'a.gif', { type: 'image/gif' })] },
    });
    expect(await screen.findByText('Use uma imagem JPEG, PNG ou WebP.')).toBeVisible();
    expect(prepare).not.toHaveBeenCalled();
    expect(journey.journey.uploadCapture).not.toHaveBeenCalled();
  });

  it('prepara (compressão + miniatura), envia com legenda e aparece na galeria', async () => {
    const thumbnail = new Blob(['t'], { type: 'image/webp' });
    const prepared = new Blob(['p'], { type: 'image/webp' });
    const { user, journey, prepare } = setup(
      '/biblioteca/jogo/ug-alan?aba=capturas',
      undefined,
      undefined,
      () =>
        Promise.resolve({
          image: prepared,
          mimeType: 'image/webp',
          width: 2560,
          height: 1440,
          thumbnail,
        }),
    );
    URL.createObjectURL = vi.fn(() => 'blob:previa');
    URL.revokeObjectURL = vi.fn();
    await user.upload(await screen.findByLabelText('Enviar captura'), png());
    expect(prepare).toHaveBeenCalled();

    const dialog = await screen.findByRole('dialog', { name: 'Nova captura' });
    expect(within(dialog).getByAltText('Prévia da captura')).toHaveAttribute('src', 'blob:previa');
    await user.type(within(dialog).getByLabelText('Legenda (opcional)'), 'Chefe final');
    await user.click(within(dialog).getByRole('radio', { name: 'Não lembro' }));
    await user.click(within(dialog).getByRole('button', { name: 'Enviar captura' }));

    expect(journey.journey.uploadCapture).toHaveBeenCalledWith(
      'ug-alan',
      expect.stringMatching(UUID_V7),
      { image: prepared, mimeType: 'image/webp', width: 2560, height: 1440, thumbnail },
      {
        caption: 'Chefe final',
        takenOn: { date: null, precision: 'UNKNOWN' },
        completionId: null,
        momentId: null,
        visibility: 'PRIVATE',
      },
    );
    const gallery = await screen.findByRole('list', { name: 'Galeria de capturas' });
    expect(
      await within(gallery).findByRole('button', { name: 'Ampliar Chefe final' }),
    ).toBeInTheDocument();
    expect(await screen.findByText('3 capturas.')).toBeInTheDocument();
  });

  it('galeria ampliada: setas navegam, Esc fecha e o foco volta à miniatura', async () => {
    const { user } = setup('/biblioteca/jogo/ug-alan?aba=capturas');
    const thumb = await screen.findByRole('button', { name: 'Ampliar O farol' });
    await user.click(thumb);
    let dialog = await screen.findByRole('dialog', { name: 'O farol' });
    expect(within(dialog).getByRole('img', { name: 'O farol' })).toHaveAttribute(
      'src',
      'blob:original-cap-1',
    );
    expect(within(dialog).getByText(/1 de 2/)).toBeInTheDocument();

    await user.keyboard('{ArrowRight}');
    dialog = await screen.findByRole('dialog', { name: 'Sem data' });
    expect(within(dialog).getByText(/2 de 2/)).toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(thumb).toHaveFocus();
  });

  it('edita a legenda e apaga pela visualização ampliada', async () => {
    const { user, journey } = setup('/biblioteca/jogo/ug-alan?aba=capturas');
    await user.click(await screen.findByRole('button', { name: 'Ampliar O farol' }));
    await user.click(screen.getByRole('button', { name: 'Editar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Editar captura' });
    const caption = within(dialog).getByLabelText('Legenda (opcional)');
    await user.clear(caption);
    await user.type(caption, 'O farol à noite');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    expect(journey.journey.updateCapture).toHaveBeenCalledWith(
      'cap-1',
      expect.objectContaining({ caption: 'O farol à noite', completionId: 'c-alan' }),
    );

    await user.click(await screen.findByRole('button', { name: 'Ampliar O farol à noite' }));
    await user.click(screen.getByRole('button', { name: 'Apagar' }));
    expect(journey.journey.trashCapture).toHaveBeenCalledWith('cap-1');
    expect(await screen.findByText('Captura apagada.')).toBeInTheDocument();
  });
});

describe('conquistas manuais', () => {
  it('registra com ícone https, conta e recusa outro esquema', async () => {
    const { user, journey } = setup('/biblioteca/jogo/ug-alan?aba=conquistas');
    expect(await screen.findByText('Nenhuma conquista registrada.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Registrar conquista' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar conquista' });
    await user.type(within(dialog).getByLabelText('Nome'), 'Caçador de garrafas');
    await user.type(
      within(dialog).getByLabelText('Ícone (opcional)'),
      'http://exemplo.local/a.png',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(
      await within(dialog).findByText('Use um endereço que comece com https://.'),
    ).toBeVisible();

    const icon = within(dialog).getByLabelText('Ícone (opcional)');
    await user.clear(icon);
    await user.type(icon, 'https://exemplo.local/a.png');
    await user.click(within(dialog).getByRole('button', { name: 'Registrar' }));
    expect(journey.journey.saveAchievement).toHaveBeenCalledWith(
      'ug-alan',
      expect.stringMatching(UUID_V7),
      expect.objectContaining({
        name: 'Caçador de garrafas',
        description: null,
        iconUrl: 'https://exemplo.local/a.png',
      }),
      true,
    );
    expect(await screen.findByText('1 conquista.')).toBeInTheDocument();
    expect(screen.getByText('Caçador de garrafas')).toBeInTheDocument();
  });
});
