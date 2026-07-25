// Lightweight CSV export helper (no external deps).
// Safely quotes strings and handles nested objects by stringifying them.

function escapeCsvValue(value) {
  if (value === null || value === undefined) return '';
  let str;
  if (typeof value === 'object') {
    try {
      str = JSON.stringify(value);
    } catch (_) {
      str = String(value);
    }
  } else {
    str = String(value);
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Convert an array of objects to CSV text.
 * @param {Array<Object>} rows
 * @param {Array<{key: string, label?: string, get?: (row)=>any}>} [columns]
 * @returns {string}
 */
export function toCsv(rows, columns) {
  if (!Array.isArray(rows) || rows.length === 0) return '';
  const cols = columns && columns.length
    ? columns
    : Object.keys(rows[0]).map(k => ({ key: k, label: k }));
  const header = cols.map(c => escapeCsvValue(c.label || c.key)).join(',');
  const body = rows.map(row =>
    cols.map(c => escapeCsvValue(typeof c.get === 'function' ? c.get(row) : row[c.key])).join(',')
  ).join('\n');
  return `${header}\n${body}`;
}

export function downloadCsv(filename, csv) {
  const bom = '\uFEFF';
  const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  link.parentNode.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

export function exportRowsToCsv(filename, rows, columns) {
  downloadCsv(filename, toCsv(rows, columns));
}
