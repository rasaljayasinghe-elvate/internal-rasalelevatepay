function shiftDay(day: string, offset: number) {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function digestPeriod(today = new Date().toISOString().slice(0, 10)) {
  return { start: shiftDay(today, -6), end: today };
}

export function weeklyCalls(calls: { callDate: string }[], today: string) {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const monday = shiftDay(today, -((weekday + 6) % 7));
  const dated = calls.filter(({ callDate }) => callDate <= today);
  const first = dated.reduce((min, { callDate }) => callDate < min ? callDate : min, today);
  return Array.from({ length: 6 }, (_, i) => {
    const label = shiftDay(monday, (i - 5) * 7);
    const end = shiftDay(label, 7);
    const value = end <= first || !dated.length
      ? null
      : dated.filter(({ callDate }) => callDate >= label && callDate < end).length;
    return { label, value, endExclusive: end };
  });
}
