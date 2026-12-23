import { useState } from 'react';

import { cn } from '../cn';

/** Tom determinístico a partir do título (sempre o mesmo para o mesmo jogo). */
function hueOf(title: string): number {
  let hash = 0;
  for (const char of title) {
    hash = (hash * 31 + char.charCodeAt(0)) % 360;
  }
  return hash;
}

function initialsOf(title: string): string {
  const words = title
    .replace(/[^\p{L}\p{N}\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean);
  return words
    .slice(0, 2)
    .map((word) => Array.from(word)[0] ?? '')
    .join('')
    .toUpperCase();
}

interface CoverImageProps {
  title: string;
  url: string | null | undefined;
  className?: string;
  /** Capas de cartão em lista longa carregam sob demanda. */
  eager?: boolean;
  /** Sem borda nem cantos próprios: o cartão em volta decide a forma (capa sangrando, Fase 15). */
  bare?: boolean;
}

/**
 * Capa do jogo (proporção 2:3). Sem URL, ou se a imagem falhar, mostra uma capa
 * gerada: grafite com um tom próprio do jogo e as iniciais do título. A imagem
 * externa é pedida sem Referer (o host não sabe de onde veio o acesso).
 */
export function CoverImage({
  title,
  url,
  className,
  eager = false,
  bare = false,
}: CoverImageProps) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const showImage = Boolean(url) && failedUrl !== url;
  const hue = hueOf(title);

  return (
    <div
      className={cn(
        'relative aspect-[2/3] overflow-hidden bg-surface-raised',
        !bare && 'rounded-lg border border-border',
        className,
      )}
    >
      {showImage && url ? (
        <img
          src={url}
          alt={`Capa de ${title}`}
          referrerPolicy="no-referrer"
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          className="size-full object-cover"
          onError={() => {
            setFailedUrl(url);
          }}
        />
      ) : (
        <div
          role="img"
          aria-label={`Capa de ${title}`}
          className="flex size-full flex-col justify-between p-3"
          style={{
            backgroundImage: `linear-gradient(160deg, hsl(${String(hue)} 35% 22%), hsl(${String(hue)} 25% 9%))`,
          }}
        >
          <span className="h-1 w-8 rounded-full bg-accent/70" />
          <span className="font-display text-3xl text-text/90">{initialsOf(title) || '?'}</span>
          <span className="line-clamp-3 text-xs text-text/70">{title}</span>
        </div>
      )}
    </div>
  );
}
