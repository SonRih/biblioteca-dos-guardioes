import type { CharacterLook, CharacterVersion } from '../characters/look';
import type {
  Companion,
  CompanionCompletion,
  CompanionInput,
  CompanionOverview,
} from '../companions/types';
import type { HeroPose, HeroTitle } from '../companions/display';

export interface HeroDisplay {
  titleKey: string | null;
  roomLevel: number | null;
  pose: HeroPose | null;
}

/**
 * Companheiros de jornada (Fase 14.2A, ADR-071). Só online: o servidor guarda, junta e conta.
 * Todo erro vira `CompanionFailure`.
 */
export interface CompanionsPort {
  /** Salão dos Heróis: companheiros com quantas conclusões e quantos jogos. */
  list(): Promise<Companion[]>;
  /** Conclusões feitas com o companheiro, mais recentes primeiro. */
  completions(companionId: string): Promise<CompanionCompletion[]>;
  /** Cria ou edita (id v7 do cliente). */
  save(input: CompanionInput): Promise<void>;
  /** Junta `from` em `into`: as participações passam para `into` e `from` some. */
  merge(fromId: string, intoId: string): Promise<void>;
  /** Liga a um amigo do site; `null` desliga. */
  link(companionId: string, friendUserId: string | null): Promise<void>;
  /** Só quem não tem conclusões; os outros devem ser juntados. */
  remove(companionId: string): Promise<void>;
  /**
   * Troca a foto do herói (imagem já recortada) ou tira (`null`). Envia ao bucket privado,
   * liga ao herói e apaga a anterior (Fase 14.4B, ADR-079).
   */
  setPhoto(companionId: string, image: Blob | null): Promise<void>;
  /** URL assinada de curta duração da foto. */
  photoUrl(path: string): Promise<string>;
  /** Fixa (ou tira) o herói em destaque; fixar um tira o anterior. */
  setPinned(companionId: string, pinned: boolean): Promise<void>;
  /** Títulos da dupla, com o caminho de cada um (ADR-099). */
  titles(companionId: string): Promise<HeroTitle[]>;
  /** Título, sala e pose em exibição. O servidor recusa o que ainda não foi conquistado. */
  setDisplay(companionId: string, display: HeroDisplay): Promise<void>;
  /**
   * Guarda o personagem do companheiro, ou o do próprio usuário (`null` no id). Aparência `null`
   * volta ao padrão (ADR-092).
   */
  setLook(companionId: string | null, look: CharacterLook | null): Promise<void>;
  /** Visuais guardados do próprio jogador, do mais antigo para o mais novo (ADR-096). */
  versions(): Promise<CharacterVersion[]>;
  /** Guarda um visual novo (`null` no id) ou troca nome e aparência de um que já existe. */
  saveVersion(id: string | null, name: string, look: CharacterLook): Promise<void>;
  removeVersion(id: string): Promise<void>;
  /** Números da parceria e os últimos zeramentos juntos. */
  overview(): Promise<CompanionOverview>;
}
