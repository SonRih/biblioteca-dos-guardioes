import { Link } from 'react-router';

import type { ActivityType } from '../../domain/feed/types';
import { CoverImage } from '../../shared/ui/CoverImage';
import { Avatar } from '../account/components/Avatar';
import { useFriends } from '../friends/use-social';
import { ACTIVITY_TYPE_INFO } from './describe';
import { useFeedActions, useFeedPreferences, useFriendsPlaying } from './use-feed';

/** Os tipos que nascem desligados (ADR-035): são eles que enchem o feed de imagens. */
const OPTIONAL: ActivityType[] = ['CAPTURE', 'MOMENT', 'GAME_STARTED', 'GAME_ADDED'];

function OptionalTypes() {
  const preferences = useFeedPreferences();
  const { savePreferences } = useFeedActions();
  if (!preferences.data) return null;
  // A escolha aparece na hora; se o servidor recusar, volta sozinha.
  const saving = savePreferences.isPending ? savePreferences.variables : {};
  const types = { ...preferences.data.types, ...saving };
  return (
    <section aria-labelledby="titulo-tipos" className="flex flex-col gap-2">
      <h2 id="titulo-tipos" className="font-display text-lg">
        O que entra no seu feed
      </h2>
      <p className="text-sm text-muted">Vale daqui para a frente. A privacidade não muda.</p>
      {OPTIONAL.map((type) => (
        <label key={type} className="flex min-h-9 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={types[type]}
            disabled={savePreferences.isPending}
            onChange={(event) => {
              savePreferences.mutate({ [type]: event.target.checked });
            }}
          />
          {ACTIVITY_TYPE_INFO[type].label}
        </label>
      ))}
      <Link to="/configuracoes/feed" className="w-fit text-sm text-accent hover:underline">
        Escolher os tipos de atividade
      </Link>
    </section>
  );
}

/** Ao lado do feed: quem está jogando o quê, os amigos e o que você mostra. */
export function CommunitySide() {
  const playing = useFriendsPlaying();
  const friends = useFriends();
  return (
    <aside aria-label="Amigos e opções" className="flex flex-col gap-8">
      {playing.data && playing.data.length > 0 && (
        <section aria-labelledby="titulo-jogando" className="flex flex-col gap-3">
          <h2 id="titulo-jogando" className="font-display text-lg">
            Amigos jogando
          </h2>
          <ul className="flex flex-col gap-3">
            {playing.data.map((item) => (
              <li key={item.author.userId} className="flex items-center gap-3">
                <CoverImage title={item.gameTitle} url={item.coverUrl} className="w-11 shrink-0" />
                <div className="min-w-0">
                  <Link
                    to={`/u/${item.author.username}`}
                    className="block truncate font-medium hover:text-accent"
                  >
                    {item.author.displayName}
                  </Link>
                  <p className="truncate text-sm text-success">{item.gameTitle}</p>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section aria-labelledby="titulo-amigos" className="flex flex-col gap-3">
        <h2 id="titulo-amigos" className="font-display text-lg">
          Amigos
        </h2>
        {friends.data && friends.data.length > 0 ? (
          <ul className="flex flex-wrap gap-2">
            {friends.data.slice(0, 18).map((friend) => (
              <li key={friend.userId}>
                <Link
                  to={`/u/${friend.username}`}
                  title={friend.displayName}
                  aria-label={friend.displayName}
                >
                  <Avatar displayName={friend.displayName} path={friend.avatarPath} />
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">
            Com amigos aqui, o que eles jogam, publicam e zeram aparece no seu feed.
          </p>
        )}
        <Link to="/amigos" className="w-fit text-sm text-accent hover:underline">
          Encontrar amigos
        </Link>
      </section>
      <OptionalTypes />
    </aside>
  );
}
