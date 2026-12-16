/** "15/12, 21h" (no fuso do aparelho). */
export function formatCachedAt(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}, ${String(date.getHours())}h`;
}

/** "12 MB", "1,5 GB". */
export function formatBytes(bytes: number): string {
  if (bytes >= 1024 ** 3) return `${(bytes / 1024 ** 3).toFixed(1).replace('.', ',')} GB`;
  if (bytes >= 1024 ** 2) return `${String(Math.round(bytes / 1024 ** 2))} MB`;
  return `${String(Math.max(1, Math.round(bytes / 1024)))} KB`;
}
