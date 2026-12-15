import { Button } from '../../shared/ui/Button';

/** "Ver tudo" / "Ver menos" das seções do perfil: os dados já vieram, só a lista cresce. */
export function ShowAllButton({
  expanded,
  total,
  controls,
  onToggle,
}: {
  expanded: boolean;
  total: number;
  controls: string;
  onToggle: () => void;
}) {
  return (
    <Button
      variant="ghost"
      size="sm"
      className="self-start"
      aria-expanded={expanded}
      aria-controls={controls}
      onClick={onToggle}
    >
      {expanded ? 'Ver menos' : `Ver tudo (${String(total)})`}
    </Button>
  );
}
