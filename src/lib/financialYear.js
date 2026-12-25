// Indian financial years: 1 April to 31 March. A year is held as the calendar year it starts in
// (2026 = 1 April 2026 to 31 March 2027); ALL_YEARS means no year filter.
export const ALL_YEARS = null;
const PREVIOUS_YEARS = 5; // how many years before the current one the picker offers

export const yearOf = (date) => (date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1);
export const currentYear = () => yearOf(new Date());

// "2026-27", the same name the database gives the year (fyFor in src/lib/db/core.js)
export const yearLabel = (year) => (year === ALL_YEARS ? 'All years' : `${year}-${String(year + 1).slice(2)}`);

export const yearOptions = () => {
  const now = currentYear();
  return [...Array.from({ length: PREVIOUS_YEARS + 1 }, (_, i) => now - i), ALL_YEARS];
};

// First moment to last moment of the year
export const yearRange = (year) =>
  year === ALL_YEARS
    ? { from: new Date(1900, 0, 1), to: new Date(2200, 0, 1) }
    : { from: new Date(year, 3, 1), to: new Date(year + 1, 2, 31, 23, 59, 59, 999) };

export const isPastYear = (year) => year !== ALL_YEARS && year < currentYear();

// Balances are shown as on today, or as on 31 March for a year that is over
export const balanceDate = (year) => (isPastYear(year) ? new Date(year + 1, 2, 31) : new Date());
