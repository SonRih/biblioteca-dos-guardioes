import { useState } from 'react';
import { Link } from 'react-router';

import { levelSteps, RARITY_LABELS, type GameCard } from '../../domain/cards/cards';
import { SHOWCASE_SIZE } from '../../domain/cards/news';
import { Button } from '../../shared/ui/Button';
import { useHallOfFame } from '../journey/use-journey';
import { CardFlip } from './CardFlip';
import { useCardState, useSetCardShowcase } from './use-cards';

/** Pôr ou tirar do perfil. Com as três ocupadas, a pessoa escolhe qual sai. */
export function ShowcaseControl({ userGameId }: { userGameId: string }) {
  const state = useCardState().data;
  const hall = useHallOfFame().data ?? [];
  const save = useSetCardShowcase();
  const [choosing, setChoosing] = useState(false);
  if (!state) return null;
  const { showcase } = state;
  if (showcase.includes(userGameId)) {
    return (
      <Button
        variant="secondary"
        className="self-start"
        loading={save.isPending}
        onClick={() => {
          save.mutate(showcase.filter((id) => id !== userGameId));
        }}
      >
        Tirar do perfil
      </Button>
    );
  }
  if (choosing) {
    return (
      <div role="group" aria-label="Qual carta sai do perfil" className="flex flex-col gap-2">
        <p className="text-sm">O perfil mostra {SHOWCASE_SIZE} cartas. Qual sai?</p>
        <div className="flex flex-wrap gap-2">
          {showcase.map((id) => (
            <Button
              key={id}
              size="sm"
              variant="secondary"
              disabled={save.isPending}
              onClick={() => {
                save.mutate(
                  showcase.map((other) => (other === id ? userGameId : other)),
                  {
                    onSuccess: () => {
                      setChoosing(false);
                    },
                  },
                );
              }}
            >
              {hall.find((card) => card.userGameId === id)?.title ?? 'Carta'}
            </Button>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-1.5">
      <Button
        variant="secondary"
        loading={save.isPending}
        onClick={() => {
          if (showcase.length < SHOWCASE_SIZE) save.mutate([...showcase, userGameId]);
          else setChoosing(true);
        }}
      >
        Mostrar no perfil
      </Button>
      <p className="text-sm text-muted">
        Quem pode ver este jogo no seu perfil verá a carta, com a nota.
      </p>
    </div>
  );
}

/** A carta de perto, com o que a deixa mais rara e o que faz a moldura subir. */
export function CardDetail({ card }: { card: GameCard }) {
  const steps = levelSteps(card.hall);
  return (
    <div className="grid items-center gap-8 sm:grid-cols-[minmax(0,19rem)_minmax(0,1fr)]">
      <CardFlip card={card} className="mx-auto w-full max-w-76" />
      <div className="flex flex-col gap-5">
        <div>
          <h3 className="font-semibold">
            Por que é {RARITY_LABELS[card.rarity].one.toLowerCase()}
          </h3>
          {card.reasons.length > 0 ? (
            <ul className="mt-1 list-disc pl-5">
              {card.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-muted">
              Zerar de novo, zerar em co-op ou dar uma nota alta deixa esta carta mais rara.
            </p>
          )}
        </div>
        <div>
          <h3 className="font-semibold">Moldura nível {card.level} de 4</h3>
          {steps.length > 0 ? (
            <>
              <p className="mt-1 text-muted">Sobe um nível com cada um destes:</p>
              <ul className="list-disc pl-5">
                {steps.map((step) => (
                  <li key={step}>{step}</li>
                ))}
              </ul>
            </>
          ) : (
            <p className="mt-1 text-muted">Nível máximo. Não falta nada nesta carta.</p>
          )}
        </div>
        <ShowcaseControl userGameId={card.hall.userGameId} />
        <Link
          to={`/biblioteca/jogo/${card.hall.userGameId}`}
          className="self-start text-accent hover:underline"
        >
          Abrir a página do jogo
        </Link>
      </div>
    </div>
  );
}
