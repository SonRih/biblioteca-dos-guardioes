/** Entrada do dono: SteamID64, link do perfil ou nome personalizado (vanity). Sem rede. */

export type SteamProfileRef = { kind: 'id'; steamId: string } | { kind: 'vanity'; vanity: string };

const STEAM_ID64 = /^7656119\d{10}$/;
const VANITY = /^[A-Za-z0-9_-]{2,32}$/;

export function parseSteamProfile(input: unknown): SteamProfileRef | null {
  if (typeof input !== 'string') {
    return null;
  }
  const text = input.trim();
  if (text.length === 0 || text.length > 200) {
    return null;
  }
  if (STEAM_ID64.test(text)) {
    return { kind: 'id', steamId: text };
  }
  if (/^https?:\/\//i.test(text) || text.toLowerCase().startsWith('steamcommunity.com')) {
    let url: URL;
    try {
      url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    } catch {
      return null;
    }
    if (url.hostname !== 'steamcommunity.com' && url.hostname !== 'www.steamcommunity.com') {
      return null;
    }
    const [kind, value] = url.pathname.split('/').filter(Boolean);
    if (kind === 'profiles' && value && STEAM_ID64.test(value)) {
      return { kind: 'id', steamId: value };
    }
    if (kind === 'id' && value && VANITY.test(value)) {
      return { kind: 'vanity', vanity: value };
    }
    return null;
  }
  return VANITY.test(text) ? { kind: 'vanity', vanity: text } : null;
}
