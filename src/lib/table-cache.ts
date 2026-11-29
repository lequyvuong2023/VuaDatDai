type TableIdentity = { id: string; updated_at: string };

// Merge a complete Realtime row without refetching the whole lobby per move.
export function mergeTableRow<T extends TableIdentity>(rows: T[] | undefined, row: T, limit = 30): T[] {
  const current = rows ?? [];
  const previous = current.find(t => t.id === row.id);
  if (previous && Date.parse(previous.updated_at) > Date.parse(row.updated_at)) return current;
  if (previous) return current.map(t => t.id === row.id ? row : t);
  return [row, ...current].slice(0, limit);
}

export function removeTableRow<T extends TableIdentity>(rows: T[] | undefined, id: string): T[] {
  return (rows ?? []).filter(t => t.id !== id);
}