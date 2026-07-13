import React, { useMemo, useState } from 'react';
import { Download, Search, Trash2 } from 'lucide-react';
import AdminShell from '../components/AdminShell';
import WebreichBranding from '../components/WebreichBranding';
import { deletePrintEntry, getPrintEntries } from '../utils/printEntries';

const formatDateTime = (value) => {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString('mr-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  });
};

const formatDateInput = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
};

const escapeCsv = (value) => `"${String(value ?? '').replace(/"/g, '""')}"`;

const PrintEntries = () => {
  const [entries, setEntries] = useState(() => getPrintEntries());
  const [filters, setFilters] = useState({ search: '', type: 'all', from: '', to: '' });

  const filteredEntries = useMemo(() => {
    const query = filters.search.trim().toLowerCase();
    const fromTime = filters.from ? new Date(`${filters.from}T00:00:00`).getTime() : null;
    const toTime = filters.to ? new Date(`${filters.to}T23:59:59`).getTime() : null;

    return entries.filter((entry) => {
      const entryTime = new Date(entry.createdAt).getTime();
      const matchesType = filters.type === 'all' || entry.type === filters.type;
      const matchesFrom = !fromTime || entryTime >= fromTime;
      const matchesTo = !toTime || entryTime <= toTime;
      const haystack = `${entry.customerName || ''} ${entry.phone || ''} ${entry.rateName || ''} ${entry.totalDisplay || ''}`.toLowerCase();
      const matchesSearch = !query || haystack.includes(query);
      return matchesType && matchesFrom && matchesTo && matchesSearch;
    });
  }, [entries, filters]);

  const removeEntry = (id) => {
    if (!window.confirm('ही प्रिंट एन्ट्री delete करायची आहे का?')) return;
    deletePrintEntry(id);
    setEntries(getPrintEntries());
  };

  const exportEntries = () => {
    const header = ['Date', 'Type', 'Customer Name', 'Phone', 'Address', 'Rate Name', 'Total'];
    const rows = filteredEntries.map((entry) => [
      formatDateTime(entry.createdAt),
      entry.type === 'sell' ? 'Sell' : 'Purchase',
      entry.customerName,
      entry.phone,
      entry.address,
      entry.rateName,
      entry.totalDisplay,
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCsv).join(',')).join('\n');
    const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `calculator_print_entries_${formatDateInput(new Date()) || 'export'}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <AdminShell title="Rajeshwar Jewellers" subtitle="प्रिंट एन्ट्रीज">
      <main className="mx-auto max-w-7xl px-3 py-4 md:px-4">
        <section className="rounded-xl border bg-white p-3 shadow-sm md:p-4">
          <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
            <div>
              <h2 className="text-xl font-bold text-gray-900">प्रिंट एन्ट्रीज</h2>
              {/* <p className="text-sm text-gray-500">लोकल ब्राउझर DB मध्ये सेव्ह झालेल्या calculator print records.</p> */}
            </div>
            <button onClick={exportEntries} className="inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-emerald-700">
              <Download className="h-4 w-4" />
              Excel Export
            </button>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-[1fr_160px_160px_160px]">
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                value={filters.search}
                onChange={(event) => setFilters((prev) => ({ ...prev, search: event.target.value }))}
                className="w-full rounded-lg border py-2.5 pl-9 pr-3 outline-none focus:ring-2 focus:ring-amber-300"
                placeholder="नाव, फोन, रक्कम शोधा"
              />
            </label>
            <select value={filters.type} onChange={(event) => setFilters((prev) => ({ ...prev, type: event.target.value }))} className="rounded-lg border px-3 py-2.5 outline-none focus:ring-2 focus:ring-amber-300">
              <option value="all">सर्व प्रकार</option>
              <option value="sell">Sell</option>
              <option value="purchase">Purchase</option>
            </select>
            <input type="date" value={filters.from} onChange={(event) => setFilters((prev) => ({ ...prev, from: event.target.value }))} className="rounded-lg border px-3 py-2.5 outline-none focus:ring-2 focus:ring-amber-300" />
            <input type="date" value={filters.to} onChange={(event) => setFilters((prev) => ({ ...prev, to: event.target.value }))} className="rounded-lg border px-3 py-2.5 outline-none focus:ring-2 focus:ring-amber-300" />
          </div>

          <div className="mt-4 overflow-x-auto rounded-xl border">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-gray-100 text-left text-gray-700">
                <tr>
                  <th className="px-3 py-3">Date/Time</th>
                  <th className="px-3 py-3">Type</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3">Phone</th>
                  <th className="px-3 py-3">Details</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="px-3 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredEntries.length === 0 ? (
                  <tr>
                    <td colSpan="7" className="px-3 py-8 text-center text-gray-500">
                      एन्ट्री उपलब्ध नाही.
                    </td>
                  </tr>
                ) : (
                  filteredEntries.map((entry) => (
                    <tr key={entry.id} className="border-t">
                      <td className="px-3 py-3">{formatDateTime(entry.createdAt)}</td>
                      <td className="px-3 py-3">
                        <span className={`rounded-full px-2 py-1 text-xs font-bold ${entry.type === 'sell' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                          {entry.type === 'sell' ? 'Sell' : 'Purchase'}
                        </span>
                      </td>
                      <td className="px-3 py-3 font-semibold text-gray-900">{entry.customerName}</td>
                      <td className="px-3 py-3">{entry.phone}</td>
                      <td className="px-3 py-3 text-gray-600">{entry.rateName || '-'}</td>
                      <td className="px-3 py-3 text-right font-bold tabular-nums">{entry.totalDisplay}</td>
                      <td className="px-3 py-3 text-right">
                        <button onClick={() => removeEntry(entry.id)} className="inline-flex items-center justify-center rounded-lg border px-3 py-2 text-red-600 hover:bg-red-50" title="Delete">
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
      <WebreichBranding />
    </AdminShell>
  );
};

export default PrintEntries;
