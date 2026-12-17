import { Link } from 'react-router';

/**
 * "Ver como: Visitante · Amigo" (Fase 13.1B): abre o perfil como esse leitor o veria. O visitante é
 * uma leitura real sem sessão; o amigo é simulado pelo servidor só para o dono e só restringe.
 */
export function PreviewAsLinks({ username, className }: { username: string; className?: string }) {
  const base = `/u/${username}`;
  const link =
    'inline-flex h-10 items-center rounded-md border border-border-strong bg-background/60 px-3 text-sm hover:border-accent/60';
  return (
    <nav aria-label="Ver como" className={className ?? 'flex flex-wrap items-center gap-2'}>
      <span className="text-sm text-muted">Ver como:</span>
      <Link to={`${base}?como=visitante`} className={link}>
        Visitante (sem conta)
      </Link>
      <Link to={`${base}?como=amigo`} className={link}>
        Amigo
      </Link>
    </nav>
  );
}
