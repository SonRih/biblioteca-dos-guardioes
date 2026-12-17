import { useAvatarUrl } from '../account-queries';
import { AvatarImage } from './AvatarImage';

interface AvatarProps {
  displayName: string;
  path: string | null;
  size?: 'md' | 'lg' | 'xl';
  border?: string | null | undefined;
}

/** Avatar do usuário logado (URL assinada pela sessão), com a borda equipada. */
export function Avatar({ displayName, path, size = 'md', border }: AvatarProps) {
  const url = useAvatarUrl(path);
  return (
    <AvatarImage
      displayName={displayName}
      url={path ? url.data : null}
      size={size}
      border={border}
    />
  );
}
