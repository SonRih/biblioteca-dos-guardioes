/**
 * Tipos mínimos para checar as Edge Functions com o TypeScript do projeto
 * (tsconfig.functions.json). Em produção elas rodam no Deno do Supabase, que
 * resolve os imports `npm:` de verdade; aqui eles apontam para os mesmos pacotes
 * instalados no node_modules (versões fixadas iguais).
 */
declare namespace Deno {
  const env: { get(key: string): string | undefined };
  function serve(handler: (request: Request) => Response | Promise<Response>): void;
}

declare module 'npm:@supabase/supabase-js@2.117.3' {
  export * from '@supabase/supabase-js';
}

declare module 'npm:fflate@0.8.3' {
  export * from 'fflate';
}

declare module 'npm:zod@4.6.6' {
  export * from 'zod';
}
