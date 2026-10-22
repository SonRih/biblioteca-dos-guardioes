import type { WishlistInput, WishlistItem } from '../wishlist/wishlist';

/**
 * Wishlist (ADR-034, ADR-048). Ids de criação são UUID v7 do cliente.
 * Falhas são `LibraryFailure` (`already_in_library` = o jogo já está na wishlist).
 */
export interface WishlistPort {
  /** Itens do próprio usuário, ativos e comprados. */
  listMine(): Promise<WishlistItem[]>;
  add(itemId: string, gameId: string, input: WishlistInput): Promise<void>;
  /** `priceChecked`: o preço atual mudou agora (atualiza a data da verificação). */
  update(itemId: string, input: WishlistInput, priceChecked: boolean): Promise<void>;
  /** Devolve o lote da lixeira (desfazer). */
  trash(itemId: string): Promise<string>;
  /** "Comprei": idempotente; devolve o user_game (novo ou o que já existia). */
  convert(
    itemId: string,
    userGameId: string,
    options: {
      status: 'BACKLOG' | 'PLAYING';
      platformId: string | null;
      paidAmount: number | null;
    },
  ): Promise<string>;
}
