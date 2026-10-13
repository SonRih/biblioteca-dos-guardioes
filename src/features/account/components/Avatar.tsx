import { useAvatarUrl } from '../account-queries';
import { AvatarImage } from './AvatarImage';

interface AvatarProps {
  displayName: string;
  path: string | null;
  size?: 'md' | 'lg';
}

/** Avatar do usuário logado (URL assinada pela sessão). */
export function Avatar({ displayName, path, size = 'md' }: AvatarProps) {
  const url = useAvatarUrl(path);
  return <AvatarImage displayName={displayName} url={path ? url.data : null} size={size} />;
}
