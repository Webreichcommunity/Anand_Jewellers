const STORAGE_KEY = 'calculator_print_entries';

const safeParse = (value, fallback) => {
  try {
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
};

export const getPrintEntries = () => {
  if (typeof window === 'undefined') return [];
  return safeParse(localStorage.getItem(STORAGE_KEY), []);
};

export const savePrintEntry = (entry) => {
  if (typeof window === 'undefined') return entry;
  const entries = getPrintEntries();
  const nextEntry = {
    ...entry,
    id: entry.id || `print_${Date.now()}_${Math.random().toString(16).slice(2)}`,
    createdAt: entry.createdAt || new Date().toISOString(),
  };
  localStorage.setItem(STORAGE_KEY, JSON.stringify([nextEntry, ...entries]));
  return nextEntry;
};

export const deletePrintEntry = (id) => {
  if (typeof window === 'undefined') return;
  const entries = getPrintEntries().filter((entry) => entry.id !== id);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
};

export const clearPrintEntries = () => {
  if (typeof window === 'undefined') return;
  localStorage.removeItem(STORAGE_KEY);
};
