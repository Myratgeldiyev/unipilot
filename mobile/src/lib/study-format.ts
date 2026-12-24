/** "18:00" + 90 minutes → "18:00–19:30". */
export function studyTimeRange(startTime: string, durationMinutes: number): string {
  const [h, m] = startTime.split(':').map(Number);
  const end = h * 60 + m + durationMinutes;
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${pad(h)}:${pad(m)}–${pad(Math.floor(end / 60) % 24)}:${pad(end % 60)}`;
}

export function formatDuration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** Group items by their date key, keeping dates in ascending order. */
export function groupByDate<T>(items: T[], dateOf: (item: T) => string): { date: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = dateOf(item);
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, grouped]) => ({ date, items: grouped }));
}
