export function toLocalDateInputValue(dateObj = new Date()) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortRealDate(dateObj = new Date()) {
  return dateObj.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
  });
}

export function formatPrettyModalDate(isoDate = '') {
  if (!isoDate) return '';
  const d = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(d.getTime())) return isoDate;
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatRelativeLogTimestamp(iso) {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);

  const now = new Date();
  const todayStr = toLocalDateInputValue(now);
  const yest = new Date(now);
  yest.setDate(yest.getDate() - 1);
  const yestStr = toLocalDateInputValue(yest);
  const targetStr = toLocalDateInputValue(d);

  const timePart = d.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  });

  if (targetStr === todayStr) return `Today at ${timePart}`;
  if (targetStr === yestStr) return `Yesterday at ${timePart}`;

  const datePart = d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
  return `${datePart} at ${timePart}`;
}

export function resolveDateRangeWindow(rangeKey = '7d', customFrom = '', customTo = '') {
  const now = new Date();
  const todayIso = toLocalDateInputValue(now);

  let start = new Date(now);
  let end = new Date(now);

  if (rangeKey === 'today') {
    // Today -> Today
  } else if (rangeKey === 'yesterday') {
    start.setDate(start.getDate() - 1);
    end = new Date(start);
  } else if (rangeKey === '7d' || rangeKey === 'this_week') {
    start.setDate(start.getDate() - 6);
  } else if (rangeKey === 'last_week') {
    end.setDate(end.getDate() - 7);
    start = new Date(end);
    start.setDate(start.getDate() - 6);
  } else if (rangeKey === 'this_month') {
    start = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (rangeKey === 'last_month') {
    start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    end = new Date(now.getFullYear(), now.getMonth(), 0);
  } else if (rangeKey === '30d') {
    start.setDate(start.getDate() - 29);
  } else if (rangeKey === '6m') {
    start.setMonth(start.getMonth() - 6);
  } else if (rangeKey === 'this_year') {
    start = new Date(now.getFullYear(), 0, 1);
  } else if (rangeKey === 'last_year') {
    start = new Date(now.getFullYear() - 1, 0, 1);
    end = new Date(now.getFullYear() - 1, 11, 31);
  } else if (rangeKey === '1y') {
    start.setFullYear(start.getFullYear() - 1);
  } else if (rangeKey === 'custom') {
    if (customFrom) {
      const f = new Date(`${customFrom}T00:00:00`);
      if (!Number.isNaN(f.getTime())) start = f;
    } else {
      start.setDate(start.getDate() - 6);
    }
    if (customTo) {
      const t = new Date(`${customTo}T23:59:59`);
      if (!Number.isNaN(t.getTime())) end = t;
    }
  } else {
    start.setDate(start.getDate() - 6);
  }

  if (end < start) end = new Date(start);

  const fromDate = toLocalDateInputValue(start);
  const toDate = toLocalDateInputValue(end);

  const label = `${formatShortRealDate(start)} - ${formatShortRealDate(end)}`;

  return {
    rangeKey,
    fromDate,
    toDate,
    todayIso,
    label,
  };
}

export const DATE_MODAL_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'yesterday', label: 'Yesterday' },
  { id: 'this_week', label: 'This Week' },
  { id: 'last_week', label: 'Last Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'last_month', label: 'Last Month' },
  { id: '6m', label: 'Last 6 Months' },
  { id: 'this_year', label: 'This Year' },
  { id: 'last_year', label: 'Last Year' },
];

export function isIsoWithinDateWindow(iso, dateWindow) {
  if (!iso || !dateWindow?.fromDate || !dateWindow?.toDate) return true;
  const ms = new Date(iso).getTime();
  if (Number.isNaN(ms)) return true;
  const fromMs = new Date(`${dateWindow.fromDate}T00:00:00`).getTime();
  const toMs = new Date(`${dateWindow.toDate}T23:59:59.999`).getTime();
  return ms >= fromMs && ms <= toMs;
}
