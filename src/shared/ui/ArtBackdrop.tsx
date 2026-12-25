/**
 * Fundo que pega as cores de uma arte: muito borrada e esmaecida, atrás do topo da página. Só
 * decoração; sem arte, fica o brilho âmbar do site.
 */
export function ArtBackdrop({ art }: { art: string | null | undefined }) {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute -top-8 left-1/2 -z-10 h-[44rem] w-screen -translate-x-1/2 overflow-hidden [mask-image:linear-gradient(to_bottom,black_35%,transparent)]"
    >
      {art && (
        <img
          src={art}
          alt=""
          referrerPolicy="no-referrer"
          className="size-full scale-125 object-cover opacity-45 blur-3xl saturate-150"
        />
      )}
      {/* Brilho âmbar discreto no canto, a assinatura do site mesmo sem arte. */}
      <div className="absolute -left-40 -top-40 size-[36rem] rounded-full bg-accent/10 blur-3xl" />
    </div>
  );
}
