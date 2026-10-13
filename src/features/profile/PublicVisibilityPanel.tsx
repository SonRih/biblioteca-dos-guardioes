import { Link } from 'react-router';

import type { Visibility } from '../../domain/account/types';
import { Card } from '../../shared/ui/Card';

interface Audience {
  who: string;
  sees: string;
}

/**
 * Explica, a partir das configurações do próprio usuário, quem vê o quê no
 * perfil. A página pública e a pré-visualização mostram o que a RLS devolve de fato.
 */
function audiences(visibility: Visibility): Audience[] {
  const bioFor = (allowed: boolean) => (allowed ? 'nome, @, foto e bio' : 'nome, @ e foto');
  return [
    {
      who: 'Visitantes sem conta',
      sees: visibility === 'PUBLIC' ? 'nome, @, foto e bio' : 'nada (o perfil não aparece)',
    },
    { who: 'Pessoas com conta', sees: bioFor(visibility === 'PUBLIC') },
    { who: 'Amigos (em breve)', sees: bioFor(visibility !== 'PRIVATE') },
  ];
}

const LABELS: Record<Visibility, string> = {
  PRIVATE: 'Só eu',
  FRIENDS: 'Amigos',
  PUBLIC: 'Público',
};

export function PublicVisibilityPanel({
  username,
  profileVisibility,
}: {
  username: string;
  profileVisibility: Visibility;
}) {
  const path = `/u/${username}`;
  return (
    <Card>
      <h2 className="font-display text-xl">Seu perfil público</h2>
      <p className="mt-1 text-sm text-muted">
        Endereço: <span className="text-text">{path}</span> · visibilidade do perfil:{' '}
        <span className="text-text">{LABELS[profileVisibility]}</span> (muda em Configurações).
      </p>
      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-[auto_1fr] sm:gap-x-6">
        {audiences(profileVisibility).map((audience) => (
          <div key={audience.who} className="contents">
            <dt className="font-medium">{audience.who}</dt>
            <dd className="text-muted">{audience.sees}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 flex flex-wrap gap-3 text-sm">
        <Link
          to={path}
          className="rounded-md border border-border-strong px-3 py-2 hover:border-accent/60"
        >
          Ver meu perfil público
        </Link>
        <Link
          to={`${path}?como=visitante`}
          className="rounded-md border border-border-strong px-3 py-2 hover:border-accent/60"
        >
          Ver como visitante sem conta
        </Link>
      </div>
    </Card>
  );
}
