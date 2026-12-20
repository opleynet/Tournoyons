/** Date du jour (AAAA-MM-JJ) à Paris : les tournois « à venir » se comptent en jours français. */
export function todayParis(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
}
