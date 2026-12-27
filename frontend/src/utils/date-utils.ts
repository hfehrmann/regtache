import { Event, CadenceUnit } from '../api';

export function calculateDueDate(event: Event): Date | null {
  if (!event.cadence_amount || !event.cadence_unit || event.dates.length === 0) {
    return null;
  }

  // The backend already sorts dates descending, so dates[0] is the latest.
  const latestDateStr = event.dates[0].date_registered;
  const latestDate = new Date(latestDateStr);

  const dueDate = new Date(latestDate);
  const amount = event.cadence_amount;

  switch (event.cadence_unit) {
    case 'days':
      dueDate.setDate(dueDate.getDate() + amount);
      break;
    case 'weeks':
      dueDate.setDate(dueDate.getDate() + amount * 7);
      break;
    case 'months':
      dueDate.setMonth(dueDate.getMonth() + amount);
      break;
    case 'years':
      dueDate.setFullYear(dueDate.getFullYear() + amount);
      break;
  }

  return dueDate;
}

export function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric'
  });
}

export function parseISODate(isoStr: string): Date {
  return new Date(isoStr);
}
