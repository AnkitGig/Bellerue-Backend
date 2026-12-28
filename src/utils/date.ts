export function todayIso() {
  return new Date().toISOString().slice(0, 10);
}

export function formatBrusselsDate(date: Date | string) {
  const d = typeof date === 'string' ? new Date(date) : date;
  return d.toLocaleDateString('en-GB', { timeZone: 'Europe/Brussels' });
}
