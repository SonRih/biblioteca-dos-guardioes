const files = new Map<string, Promise<ArrayBuffer>>();

/** Baixa uma vez um arquivo comprimido com gzip e devolve o conteúdo aberto. */
export function loadPacked(url: string): Promise<ArrayBuffer> {
  let file = files.get(url);
  if (!file) {
    file = fetch(url).then((response) => {
      if (!response.ok || !response.body) throw new Error('modelo do personagem não carregou');
      const plain = response.body.pipeThrough(new DecompressionStream('gzip'));
      return new Response(plain).arrayBuffer();
    });
    file.catch(() => files.delete(url));
    files.set(url, file);
  }
  return file;
}
