import { useEffect, useMemo, useRef, useState } from 'react';

import { validateAvatarInput } from '../../application/account/account-use-cases';
import type { CropArea } from '../../domain/account/avatar-crop';
import { AVATAR_MIME_TYPES } from '../../domain/account/types';
import type { Companion } from '../../domain/companions/types';
import { uuidv7 } from '../../shared/id';
import { Button } from '../../shared/ui/Button';
import { Dialog } from '../../shared/ui/Dialog';
import { FormError } from '../../shared/ui/FormError';
import { Input } from '../../shared/ui/Input';
import { Select } from '../../shared/ui/Select';
import { Textarea } from '../../shared/ui/Textarea';
import { accountErrorMessage } from '../account/messages';
import { useDependencies } from '../core/dependencies-context';
import { useFriends } from '../friends/use-social';
import { AvatarCropDialog } from '../profile/AvatarCropDialog';
import { CompanionAvatar } from './CompanionAvatar';
import { COMPANION_COLORS } from './colors';
import { companionErrorMessage, useCompanionActions } from './use-companions';

/** O que acontece com a foto ao salvar: manter, trocar pela recortada ou tirar. */
type PhotoChange = { kind: 'keep' } | { kind: 'set'; image: Blob } | { kind: 'remove' };

/**
 * Cadastro do herói (Fase 14.4B): nome, apelido, foto (com o mesmo recorte do perfil),
 * cor, ícone, observação e, opcionalmente, a ligação com um amigo do app. O herói é
 * qualquer pessoa que o dono decidir registrar; nada depende da ligação.
 *
 * O recorte abre no lugar deste diálogo (nunca dois modais ao mesmo tempo); o que foi
 * digitado continua aqui.
 */
export function HeroDialog({
  open,
  companion,
  onClose,
  onSaved,
}: {
  open: boolean;
  /** `null` cadastra um herói novo. */
  companion: Companion | null;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  // Cada abertura começa do herói (ou vazia): o editor só existe enquanto está aberto.
  if (!open) return null;
  return (
    <HeroEditor
      key={companion?.id ?? 'novo'}
      companion={companion}
      onClose={onClose}
      onSaved={onSaved}
    />
  );
}

function HeroEditor({
  companion,
  onClose,
  onSaved,
}: {
  companion: Companion | null;
  onClose: () => void;
  onSaved?: (id: string) => void;
}) {
  const deps = useDependencies();
  const friends = useFriends();
  const { save, setPhoto, link } = useCompanionActions();
  const fileInput = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(companion?.name ?? '');
  const [nickname, setNickname] = useState(companion?.nickname ?? '');
  const [note, setNote] = useState(companion?.note ?? '');
  const [color, setColor] = useState(companion?.color ?? '');
  const [icon, setIcon] = useState(companion?.icon ?? '');
  const [friendId, setFriendId] = useState('');
  const [photo, setPhotoChange] = useState<PhotoChange>({ kind: 'keep' });
  const [chosen, setChosen] = useState<File | null>(null);
  const [cropping, setCropping] = useState(false);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);

  const preview = useMemo(
    () => (photo.kind === 'set' ? URL.createObjectURL(photo.image) : null),
    [photo],
  );
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const hasPhoto = photo.kind === 'set' || (photo.kind === 'keep' && Boolean(companion?.photoPath));
  const canLink = !companion?.linkedUserId && (friends.data?.length ?? 0) > 0;
  const title = companion ? 'Editar herói' : 'Novo herói';

  const submit = async () => {
    const clean = name.trim();
    if (!clean) return;
    const id = companion?.id ?? uuidv7();
    setSaving(true);
    setFailure(null);
    try {
      await save.mutateAsync({ id, name: clean, nickname, note, color, icon });
      if (photo.kind === 'set') {
        await setPhoto.mutateAsync({ companionId: id, image: photo.image });
      } else if (photo.kind === 'remove' && companion?.photoPath) {
        await setPhoto.mutateAsync({ companionId: id, image: null });
      }
      if (friendId) {
        await link.mutateAsync({ companionId: id, friendUserId: friendId });
      }
      onSaved?.(id);
      onClose();
    } catch (error) {
      setFailure(error);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <Dialog open={!cropping} onClose={onClose} title={title} className="max-w-lg">
        <form
          aria-label={title}
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <div className="flex items-center gap-4">
            {preview ? (
              <img
                src={preview}
                alt={`Foto nova de ${name || 'herói'}`}
                className="size-20 shrink-0 rounded-full border-2 border-accent object-cover"
              />
            ) : (
              <CompanionAvatar
                size="md"
                className="size-20"
                companion={{
                  name: name || '?',
                  icon: icon || null,
                  color: color || null,
                  photoPath: photo.kind === 'keep' ? (companion?.photoPath ?? null) : null,
                }}
              />
            )}
            <div className="flex flex-col gap-2">
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => fileInput.current?.click()}>
                  {hasPhoto ? 'Trocar foto' : 'Enviar foto'}
                </Button>
                {hasPhoto && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setPhotoChange({ kind: 'remove' });
                    }}
                  >
                    Tirar foto
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted">
                JPEG, PNG ou WebP. Só você vê a foto, nunca aparece para outras pessoas.
              </p>
              <input
                ref={fileInput}
                type="file"
                accept={AVATAR_MIME_TYPES.join(',')}
                className="sr-only"
                aria-label="Escolher foto do herói"
                onChange={(event) => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (!file) return;
                  try {
                    validateAvatarInput(file);
                    setPhotoError(null);
                    setChosen(file);
                    setCropping(true);
                  } catch (error) {
                    setPhotoError(accountErrorMessage(error));
                  }
                }}
              />
              <FormError message={photoError} />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Nome</span>
              <Input
                value={name}
                maxLength={80}
                required
                placeholder="Ex.: SonecaDC"
                onChange={(event) => {
                  setName(event.target.value);
                }}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Apelido (opcional)</span>
              <Input
                value={nickname}
                maxLength={40}
                onChange={(event) => {
                  setNickname(event.target.value);
                }}
              />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">Ícone (um emoji, opcional)</span>
              <Input
                value={icon}
                maxLength={8}
                onChange={(event) => {
                  setIcon(event.target.value);
                }}
              />
            </label>
            <fieldset className="flex flex-col gap-1 text-sm">
              <legend className="font-medium">Cor (opcional)</legend>
              <div className="flex flex-wrap items-center gap-2">
                {COMPANION_COLORS.map((value) => (
                  <label key={value} className="cursor-pointer">
                    <input
                      type="radio"
                      name="cor-heroi"
                      value={value}
                      checked={color === value}
                      className="peer sr-only"
                      aria-label={`Cor ${value}`}
                      onChange={() => {
                        setColor(value);
                      }}
                    />
                    <span
                      className="block size-6 rounded-full border-2 border-transparent peer-checked:border-text peer-focus-visible:outline peer-focus-visible:outline-2"
                      style={{ backgroundColor: value }}
                    />
                  </label>
                ))}
                {color && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setColor('');
                    }}
                  >
                    Sem cor
                  </Button>
                )}
              </div>
            </fieldset>
          </div>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Observação (opcional, só você vê)</span>
            <Textarea
              value={note}
              maxLength={280}
              className="min-h-16"
              placeholder="Ex.: parceiro de Borderlands"
              onChange={(event) => {
                setNote(event.target.value);
              }}
            />
          </label>

          {canLink && (
            <label className="flex flex-col gap-1 text-sm">
              <span className="font-medium">É seu amigo no app? (opcional)</span>
              <Select
                value={friendId}
                onChange={(event) => {
                  setFriendId(event.target.value);
                }}
              >
                <option value="">Não, só registrar o nome</option>
                {friends.data?.map((friend) => (
                  <option key={friend.userId} value={friend.userId}>
                    {friend.displayName} (@{friend.username})
                  </option>
                ))}
              </Select>
              <span className="text-xs text-muted">
                Só um atalho: o Salão funciona igual para quem não usa o app.
              </span>
            </label>
          )}

          <FormError message={failure ? companionErrorMessage(failure) : null} />
          <div className="flex justify-end gap-2">
            <Button variant="ghost" onClick={onClose}>
              Cancelar
            </Button>
            <Button type="submit" loading={saving} disabled={name.trim() === ''}>
              {companion ? 'Salvar' : 'Cadastrar herói'}
            </Button>
          </div>
        </form>
      </Dialog>
      <AvatarCropDialog
        file={chosen}
        busy={false}
        onCancel={() => {
          setChosen(null);
          setCropping(false);
        }}
        onConfirm={(area: CropArea) => {
          const file = chosen;
          setChosen(null);
          setCropping(false);
          if (!file) return;
          deps.media.cropAvatar(file, area).then(
            (image) => {
              setPhotoChange({ kind: 'set', image });
            },
            () => {
              setPhotoError('Não foi possível recortar essa foto. Tente outra.');
            },
          );
        }}
      />
    </>
  );
}
