// Migrations novas ordenam depois da última da main (revisão da Fase 7).
//
// Migrations aplicadas são imutáveis e rodam em ordem de carimbo. Uma migration
// nova com carimbo menor que o da última já existente rodaria "no passado" num
// banco novo e depois dela num banco antigo. Este script falha nesse caso.
//
// Uso: node scripts/check-migration-order.mjs [ref-base]   (padrão: origin/main)
import { execFileSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const DIR = 'supabase/migrations';
const NAME = /^(\d{14})_[a-z0-9_]+\.sql$/;
const base = process.argv[2] ?? 'origin/main';

const stamp = (file) => NAME.exec(file)?.[1];

const local = readdirSync(DIR).filter((file) => file.endsWith('.sql'));
const onBase = execFileSync('git', ['ls-tree', '--name-only', `${base}:${DIR}`], {
  encoding: 'utf8',
})
  .split('\n')
  .filter((file) => file.endsWith('.sql'));

const errors = [];
for (const file of local) {
  if (!stamp(file)) {
    errors.push(`${file}: nome fora do padrão AAAAMMDDHHMMSS_nome.sql`);
  }
}

const stamps = local.map(stamp).filter(Boolean);
const repeated = stamps.filter((value, index) => stamps.indexOf(value) !== index);
for (const value of new Set(repeated)) {
  errors.push(`carimbo repetido: ${value}`);
}

const removed = onBase.filter((file) => !local.includes(file));
for (const file of removed) {
  errors.push(`${file}: migration da ${base} removida ou renomeada (são imutáveis)`);
}

const last = onBase.map(stamp).filter(Boolean).sort().at(-1) ?? '';
const added = local.filter((file) => !onBase.includes(file)).sort();
for (const file of added) {
  if ((stamp(file) ?? '') <= last) {
    errors.push(`${file}: carimbo não é maior que o da última migration da ${base} (${last})`);
  }
}

if (errors.length > 0) {
  console.error('Ordem das migrations inválida:');
  for (const error of errors) {
    console.error(`  - ${error}`);
  }
  process.exit(1);
}
console.log(
  `Ordem das migrations ok: ${String(added.length)} nova(s) depois de ${last || '(nenhuma)'}.`,
);
