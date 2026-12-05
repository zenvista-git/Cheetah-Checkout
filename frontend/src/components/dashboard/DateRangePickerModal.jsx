import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Calendar, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import {
  DATE_MODAL_PRESETS,
  formatPrettyModalDate,
  resolveDateRangeWindow,
  toLocalDateInputValue,
} from '../../utils/dateRange';

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function buildCalendarDays(year, month) {
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevMonthDays = new Date(year, month, 0).getDate();

  const cells = [];
  for (let i = firstDay - 1; i >= 0; i--) {
    const d = new Date(year, month - 1, prevMonthDays - i);
    cells.push({ iso: toLocalDateInputValue(d), day: d.getDate(), outside: true });
  }
  for (let day = 1; day <= daysInMonth; day++) {
    const d = new Date(year, month, day);
    cells.push({ iso: toLocalDateInputValue(d), day, outside: false });
  }
  while (cells.length % 7 !== 0 || cells.length < 42) {
    const nextIdx = cells.length - (firstDay + daysInMonth) + 1;
    const d = new Date(year, month + 1, nextIdx);
    cells.push({ iso: toLocalDateInputValue(d), day: d.getDate(), outside: true });
  }
  return cells;
}

export default function DateRangePickerModal({ value, onApply }) {
  const [open, setOpen] = useState(false);

  const [draftRangeKey, setDraftRangeKey] = useState(value?.rangeKey || '7d');
  const [draftFrom, setDraftFrom] = useState(value?.fromDate || toLocalDateInputValue());
  const [draftTo, setDraftTo] = useState(value?.toDate || toLocalDateInputValue());
  const [pickingEnd, setPickingEnd] = useState(false);

  const now = new Date();
  const todayIso = toLocalDateInputValue(now);

  const initialLeft = (() => {
    const base = value?.toDate ? new Date(`${value.toDate}T00:00:00`) : new Date();
    const d = new Date(base.getFullYear(), base.getMonth() - 1, 1);
    return { year: d.getFullYear(), month: d.getMonth() };
  })();

  const [viewMonth, setViewMonth] = useState(initialLeft);

  useEffect(() => {
    if (!open) return;
    setDraftRangeKey(value?.rangeKey || '7d');
    setDraftFrom(value?.fromDate || todayIso);
    setDraftTo(value?.toDate || todayIso);
    setPickingEnd(false);
    const base = value?.toDate ? new Date(`${value.toDate}T00:00:00`) : new Date();
    const prev = new Date(base.getFullYear(), base.getMonth() - 1, 1);
    setViewMonth({ year: prev.getFullYear(), month: prev.getMonth() });
  }, [open, value?.rangeKey, value?.fromDate, value?.toDate, todayIso]);

  const rightDate = new Date(viewMonth.year, viewMonth.month + 1, 1);
  const leftCells = buildCalendarDays(viewMonth.year, viewMonth.month);
  const rightCells = buildCalendarDays(rightDate.getFullYear(), rightDate.getMonth());

  const handlePresetClick = (presetId) => {
    const resolved = resolveDateRangeWindow(presetId);
    setDraftRangeKey(presetId);
    setDraftFrom(resolved.fromDate);
    setDraftTo(resolved.toDate);
    setPickingEnd(false);
    const endDt = new Date(`${resolved.toDate}T00:00:00`);
    const prev = new Date(endDt.getFullYear(), endDt.getMonth() - 1, 1);
    setViewMonth({ year: prev.getFullYear(), month: prev.getMonth() });
  };

  const handleDayClick = (iso) => {
    if (iso > todayIso) return;
    setDraftRangeKey('custom');
    if (!pickingEnd) {
      setDraftFrom(iso);
      setDraftTo(iso);
      setPickingEnd(true);
    } else {
      if (iso < draftFrom) {
        setDraftTo(draftFrom);
        setDraftFrom(iso);
      } else {
        setDraftTo(iso);
      }
      setPickingEnd(false);
    }
  };

  const shiftMonth = (delta) => {
    const d = new Date(viewMonth.year, viewMonth.month + delta, 1);
    setViewMonth({ year: d.getFullYear(), month: d.getMonth() });
  };

  const yearOptions = [];
  for (let y = now.getFullYear() - 3; y <= now.getFullYear(); y++) {
    yearOptions.push(y);
  }

  const handleApply = () => {
    onApply?.({
      rangeKey: draftRangeKey,
      fromDate: draftFrom,
      toDate: draftTo,
    });
    setOpen(false);
  };

  const renderMonthGrid = (title, cells) => (
    <div className="flex-1 min-w-[15rem]">
      <p className="mb-2 text-center font-arch text-xs font-black text-[#2B1600]">{title}</p>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[0.6875rem] font-bold text-[#2B1600]/45 mb-1">
        {WEEKDAYS.map((w) => (
          <span key={w} className="py-1">
            {w}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
        {cells.map((c) => {
          const isFuture = c.iso > todayIso;
          const isStart = c.iso === draftFrom;
          const isEnd = c.iso === draftTo;
          const isEdge = !c.outside && (isStart || isEnd);
          const inRange = !c.outside && c.iso > draftFrom && c.iso < draftTo;

          return (
            <button
              key={c.iso}
              type="button"
              disabled={isFuture || c.outside}
              onClick={() => handleDayClick(c.iso)}
              className={`h-8 w-full flex items-center justify-center font-mono text-xs transition-all ${
                c.outside
                  ? 'text-[#2B1600]/20 cursor-default'
                  : isFuture
                  ? 'text-[#2B1600]/25 cursor-not-allowed'
                  : isEdge
                  ? 'rounded-full bg-[#2B1600] font-black text-[#CFB37F] shadow-xs cursor-pointer'
                  : inRange
                  ? 'bg-[#F3ECE0] font-bold text-[#2B1600] cursor-pointer'
                  : 'rounded-full font-semibold text-[#2B1600] hover:bg-[#FAF8F4] cursor-pointer'
              }`}
            >
              {c.day}
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-[#2B1600]/12 bg-white px-4 py-2.5 text-xs sm:text-sm font-bold text-[#2B1600] shadow-xs transition-all hover:border-[#CFB37F]"
      >
        <Calendar className="h-4 w-4 text-[#A76F2E]" />
        <span>{value?.label}</span>
        <ChevronDown className="h-3.5 w-3.5 text-[#2B1600]/55" />
      </button>

      {open &&
        createPortal(
          <div
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-[130] flex items-center justify-center bg-[#1A0D00]/55 p-4 backdrop-blur-xs"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[46rem] overflow-hidden rounded-[1.5rem] border border-[#CFB37F]/50 bg-white shadow-2xl"
            >
              {/* Modal Header */}
              <div className="flex items-center justify-between border-b border-[#2B1600]/10 px-6 py-4">
                <h3 className="font-arch text-base font-black text-[#2B1600]">Date Picker</h3>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="cursor-pointer rounded-lg p-1 text-[#2B1600]/60 hover:bg-[#FAF8F4] hover:text-[#2B1600]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="flex flex-col sm:flex-row">
                {/* Left Presets Column */}
                <aside className="w-full sm:w-44 shrink-0 border-b sm:border-b-0 sm:border-r border-[#2B1600]/10 bg-[#FAF8F4]/70 py-2">
                  {DATE_MODAL_PRESETS.map((preset) => {
                    const active = draftRangeKey === preset.id;
                    return (
                      <button
                        key={preset.id}
                        type="button"
                        onClick={() => handlePresetClick(preset.id)}
                        className={`flex w-full cursor-pointer items-center px-5 py-2 text-left text-xs font-bold transition-colors ${
                          active
                            ? 'bg-[#2B1600] text-[#CFB37F]'
                            : 'text-[#2B1600]/75 hover:bg-white hover:text-[#2B1600]'
                        }`}
                      >
                        {preset.label}
                      </button>
                    );
                  })}
                </aside>

                {/* Right Dual Calendar Workspace */}
                <div className="flex-1 p-5 space-y-4">
                  {/* Top Start / End Display Inputs */}
                  <div className="grid grid-cols-2 gap-3">
                    <div
                      className={`rounded-xl border px-3.5 py-2 text-center text-xs font-bold ${
                        !pickingEnd
                          ? 'border-[#2B1600] bg-[#FAF8F4] text-[#2B1600]'
                          : 'border-[#2B1600]/15 bg-white text-[#2B1600]/80'
                      }`}
                    >
                      {formatPrettyModalDate(draftFrom)}
                    </div>
                    <div
                      className={`rounded-xl border px-3.5 py-2 text-center text-xs font-bold ${
                        pickingEnd
                          ? 'border-[#2B1600] bg-[#FAF8F4] text-[#2B1600]'
                          : 'border-[#2B1600]/15 bg-white text-[#2B1600]/80'
                      }`}
                    >
                      {formatPrettyModalDate(draftTo)}
                    </div>
                  </div>

                  {/* Month / Year Header Controls */}
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => shiftMonth(-1)}
                      className="cursor-pointer rounded-lg border border-[#2B1600]/12 bg-[#FAF8F4] p-1.5 text-[#2B1600] hover:bg-white"
                    >
                      <ChevronLeft className="h-4 w-4" />
                    </button>

                    <div className="flex items-center gap-2 text-xs font-bold text-[#2B1600]">
                      <select
                        value={viewMonth.month}
                        onChange={(e) =>
                          setViewMonth((p) => ({ ...p, month: Number(e.target.value) }))
                        }
                        className="cursor-pointer rounded-lg border border-[#2B1600]/12 bg-[#FAF8F4] px-2.5 py-1 outline-none"
                      >
                        {MONTHS.map((m, idx) => (
                          <option key={m} value={idx}>
                            {m}
                          </option>
                        ))}
                      </select>

                      <select
                        value={viewMonth.year}
                        onChange={(e) =>
                          setViewMonth((p) => ({ ...p, year: Number(e.target.value) }))
                        }
                        className="cursor-pointer rounded-lg border border-[#2B1600]/12 bg-[#FAF8F4] px-2.5 py-1 outline-none"
                      >
                        {yearOptions.map((yr) => (
                          <option key={yr} value={yr}>
                            {yr}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      onClick={() => shiftMonth(1)}
                      className="cursor-pointer rounded-lg border border-[#2B1600]/12 bg-[#FAF8F4] p-1.5 text-[#2B1600] hover:bg-white"
                    >
                      <ChevronRight className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Dual Calendar Grids */}
                  <div className="flex flex-col md:flex-row gap-5">
                    {renderMonthGrid(`${MONTHS[viewMonth.month]} ${viewMonth.year}`, leftCells)}
                    {renderMonthGrid(
                      `${MONTHS[rightDate.getMonth()]} ${rightDate.getFullYear()}`,
                      rightCells
                    )}
                  </div>
                </div>
              </div>

              {/* Footer Actions */}
              <div className="flex items-center justify-between border-t border-[#2B1600]/10 bg-[#FAF8F4]/50 px-6 py-3.5">
                <span className="text-[0.6875rem] font-semibold text-[#2B1600]/55">
                  {pickingEnd ? 'Select end date on calendar' : 'Click any preset or pick custom range'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    className="cursor-pointer rounded-xl border border-[#2B1600]/15 bg-white px-4 py-2 text-xs font-bold text-[#2B1600]"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={handleApply}
                    className="cursor-pointer rounded-xl bg-[#2B1600] px-5 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]"
                  >
                    Apply
                  </button>
                </div>
              </div>
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
