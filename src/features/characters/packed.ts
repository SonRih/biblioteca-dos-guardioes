const files = new Map<string, Promise<ArrayBuffer>>();

/** Baixa um arquivo comprimido com gzip e devolve o conteúdo aberto. */
export async function openPacked(url: string): Promise<ArrayBuffer> {
  const response = await fetch(url);
  if (!response.ok || !response.body) throw new Error('modelo do personagem não carregou');
  const plain = response.body.pipeThrough(new DecompressionStream('gzip'));
  return new Response(plain).arrayBuffer();
}

/** O mesmo, uma vez só por endereço: para o que várias telas dividem. */
export function loadPacked(url: string): Promise<ArrayBuffer> {
  let file = files.get(url);
  if (!file) {
    file = openPacked(url);
    file.catch(() => files.delete(url));
    files.set(url, file);
  }
  return file;
}
