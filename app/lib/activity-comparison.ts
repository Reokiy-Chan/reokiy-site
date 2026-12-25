export type ActivityDay = { date: string; visits: number; codes: number; visitsObserved: boolean }

/** Compare complete calendar days. A missing visit day could be zero traffic or a tracking outage. */
export function compareActivity(
  days: ActivityDay[],
  currentFrom: string,
  previousFrom: string,
  through: string,
  field: 'visits' | 'codes',
) {
  const within = days.filter((day) => day.date >= previousFrom && day.date <= through)
  const currentDays = within.filter((day) => day.date >= currentFrom)
  const previousDays = within.filter((day) => day.date < currentFrom)
  const sum = (period: ActivityDay[]) => period.reduce((total, day) => total + day[field], 0)
  const current = sum(currentDays)
  const previous = sum(previousDays)
  const comparable = currentDays.length === 30 && previousDays.length === 30 &&
    (field !== 'visits' || within.every((day) => day.visitsObserved))
  return { current, previous, deltaPct: comparable && previous > 0 ? Math.round((current - previous) / previous * 100) : null }
}
