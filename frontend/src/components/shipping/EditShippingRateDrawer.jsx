import { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { FileUp, Plus, Truck, X } from 'lucide-react';

export default function EditShippingRateDrawer({ rate, zoneName, onClose, onSave }) {
  const isNew = !rate?.id;
  const [name, setName] = useState(rate?.name || 'Standard');
  const [estimatedTime, setEstimatedTime] = useState(rate?.estimatedTime || '');
  const [type, setType] = useState(rate?.type === 'price' ? 'price' : 'weight');
  const [conditions, setConditions] = useState(() =>
    Array.isArray(rate?.conditions) && rate.conditions.length > 0
      ? rate.conditions.map((c) => ({
          min: c.min ?? 0,
          max: c.max ?? '',
          charge: c.charge ?? 0,
        }))
      : [{ min: 0, max: type === 'price' ? 999 : 5, charge: 0 }]
  );
  const [codActive, setCodActive] = useState(Boolean(rate?.codActive));
  const [blockedPincodesCount, setBlockedPincodesCount] = useState(Number(rate?.blockedPincodesCount || 0));
  const [uploadedFileName, setUploadedFileName] = useState('');
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef(null);

  const updateCondition = (idx, field, val) => {
    setConditions((prev) => prev.map((c, i) => (i === idx ? { ...c, [field]: val } : c)));
  };

  const addConditionRow = () => {
    const last = conditions[conditions.length - 1];
    const nextMin = last && last.max !== '' ? Number(last.max) + (type === 'weight' ? 0.1 : 1) : 0;
    setConditions((prev) => [
      ...prev,
      { min: Number(nextMin.toFixed(1)), max: '', charge: 0 },
    ]);
  };

  const removeConditionRow = (idx) => {
    if (conditions.length <= 1) return;
    setConditions((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCsvUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const pins = text
      .split(/[\r\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => /^\d{6}$/.test(s));
    setUploadedFileName(file.name);
    setBlockedPincodesCount(pins.length || Math.max(1, text.split(/\r?\n/).filter(Boolean).length - 1));
  };

  const handleDownloadSample = () => {
    const csv = ['pincode,reason', '190001,Remote snow zone', '795001,Service temporarily paused', '462037,COD restricted']
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'sample-non-serviceable-pincodes.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || saving) return;
    setSaving(true);
    try {
      await onSave({
        id: rate?.id,
        name: name.trim(),
        estimatedTime: estimatedTime.trim(),
        type,
        conditions,
        codActive,
        active: rate?.active !== undefined ? rate.active : true,
        blockedPincodesCount,
      });
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div
      onClick={onClose}
      className="fixed inset-0 z-[100] flex justify-end bg-[#2B1600]/55 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex h-full w-full max-w-[31rem] flex-col bg-white shadow-[-1rem_0_3rem_rgba(43,22,0,0.25)] border-l border-[#CFB37F]/45"
      >
        {/* Luxury Deep Espresso Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#CFB37F]/25 bg-[#2B1600] px-6 py-4 text-[#FAF8F4]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#CFB37F]/40 bg-[#CFB37F]/15 text-[#CFB37F]">
              <Truck className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-arch text-lg font-black text-[#CFB37F]">
                {isNew ? 'Add Shipping Rate' : 'Edit Shipping Rate'}
              </h3>
              {zoneName && (
                <p className="text-[0.6875rem] font-semibold text-[#FAF8F4]/70">
                  Zone: <span className="text-[#CFB37F]">{zoneName}</span>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close drawer"
            className="cursor-pointer rounded-xl p-1.5 text-[#CFB37F]/80 transition-colors hover:bg-white/10 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <form onSubmit={handleSubmit} className="flex flex-1 flex-col justify-between overflow-y-auto bg-[#FAF8F4]/35 p-6 space-y-5">
          <div className="space-y-5 text-xs sm:text-sm">
            <div>
              <label className="block text-xs font-bold text-[#2B1600]">Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Standard"
                className="mt-1.5 w-full rounded-xl border border-[#2B1600]/15 bg-white px-3.5 py-2.5 text-sm font-semibold text-[#2B1600] outline-none focus:border-[#CFB37F] focus:ring-2 focus:ring-[#CFB37F]/25"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#2B1600]">
                Estimated Time <span className="font-normal text-[#2B1600]/50">(optional)</span>
              </label>
              <input
                type="text"
                value={estimatedTime}
                onChange={(e) => setEstimatedTime(e.target.value)}
                placeholder="3-5 Business days"
                className="mt-1.5 w-full rounded-xl border border-[#2B1600]/15 bg-white px-3.5 py-2.5 text-sm text-[#2B1600] outline-none focus:border-[#CFB37F] focus:ring-2 focus:ring-[#CFB37F]/25"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-bold text-[#2B1600]">Rate Calculation Type</p>
              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'price', label: 'Based on order price' },
                  { id: 'weight', label: 'Based on order weight' },
                ].map((opt) => (
                  <label
                    key={opt.id}
                    onClick={() => setType(opt.id)}
                    className={`flex cursor-pointer items-center gap-2.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition-all ${
                      type === opt.id
                        ? 'border-[#CFB37F] bg-[#2B1600] text-[#CFB37F] shadow-[-0.125rem_0.125rem_0_0_#CFB37F]'
                        : 'border-[#2B1600]/12 bg-white text-[#2B1600]/75 hover:border-[#CFB37F]'
                    }`}
                  >
                    <span
                      className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                        type === opt.id ? 'border-[#CFB37F]' : 'border-[#2B1600]/30'
                      }`}
                    >
                      {type === opt.id && <span className="h-2 w-2 rounded-full bg-[#CFB37F]" />}
                    </span>
                    <span>{opt.label}</span>
                  </label>
                ))}
              </div>
            </div>

            {/* Pricing Conditions */}
            <div className="space-y-3">
              <p className="text-xs font-bold text-[#2B1600]">Pricing Conditions</p>

              <div className="rounded-2xl border border-[#CFB37F]/45 bg-[#FAF8F4] p-4 space-y-3">
                <div className="grid grid-cols-12 gap-2 text-[0.6875rem] font-bold uppercase tracking-wider text-[#2B1600]/65">
                  <span className="col-span-4">
                    {type === 'weight' ? 'Min Weight' : 'Min Price'}
                  </span>
                  <span className="col-span-4">
                    {type === 'weight' ? 'Max Weight' : 'Max Price'}
                  </span>
                  <span className="col-span-4">Shipping Fee</span>
                </div>

                {conditions.map((cond, idx) => (
                  <div key={idx} className="grid grid-cols-12 items-center gap-2">
                    <div className="col-span-4 flex items-center rounded-xl border border-[#2B1600]/15 bg-white px-2.5 py-2 text-xs focus-within:border-[#CFB37F]">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={cond.min}
                        onChange={(e) => updateCondition(idx, 'min', e.target.value)}
                        className="w-full font-mono font-bold text-[#2B1600] outline-none"
                      />
                      <span className="ml-1 shrink-0 font-mono text-[0.6875rem] font-bold text-[#A76F2E]">
                        {type === 'weight' ? 'Kg' : '₹'}
                      </span>
                    </div>

                    <div className="col-span-4 flex items-center rounded-xl border border-[#2B1600]/15 bg-white px-2.5 py-2 text-xs focus-within:border-[#CFB37F]">
                      <input
                        type="number"
                        step="0.1"
                        min="0"
                        value={cond.max}
                        placeholder="∞"
                        onChange={(e) => updateCondition(idx, 'max', e.target.value)}
                        className="w-full font-mono font-bold text-[#2B1600] outline-none"
                      />
                      <span className="ml-1 shrink-0 font-mono text-[0.6875rem] font-bold text-[#A76F2E]">
                        {type === 'weight' ? 'Kg' : '₹'}
                      </span>
                    </div>

                    <div className="col-span-4 flex items-center gap-1.5">
                      <div className="flex flex-1 items-center rounded-xl border border-[#2B1600]/15 bg-white px-2.5 py-2 text-xs focus-within:border-[#CFB37F]">
                        <span className="mr-1 font-mono text-[0.6875rem] font-bold text-[#A76F2E]">₹</span>
                        <input
                          type="number"
                          min="0"
                          value={cond.charge}
                          onChange={(e) => updateCondition(idx, 'charge', e.target.value)}
                          className="w-full font-mono font-bold text-[#2B1600] outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={conditions.length <= 1}
                        onClick={() => removeConditionRow(idx)}
                        aria-label="Remove condition"
                        className="cursor-pointer rounded-lg border border-[#2B1600]/12 bg-white p-1.5 text-[#2B1600]/65 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-35"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}

                <label className="flex cursor-pointer items-center gap-2.5 pt-1 text-xs font-bold text-[#2B1600]">
                  <input
                    type="checkbox"
                    checked={codActive}
                    onChange={(e) => setCodActive(e.target.checked)}
                    className="h-4 w-4 rounded accent-[#2B1600]"
                  />
                  <span>Accept cash on delivery (COD)</span>
                </label>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={addConditionRow}
                  className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-[#CFB37F] bg-white px-3.5 py-1.5 text-xs font-bold text-[#2B1600] transition-all hover:bg-[#FAF8F4]"
                >
                  <Plus className="h-3.5 w-3.5 text-[#A76F2E]" />
                  <span>Add Rate</span>
                </button>
              </div>
            </div>

            {/* Non-serviceable PIN Codes */}
            <div className="space-y-2">
              <p className="text-xs font-bold text-[#2B1600]">
                Non-serviceable PIN Codes <span className="font-normal text-[#2B1600]/50">(optional)</span>
              </p>

              <div className="flex items-center justify-between gap-3 rounded-2xl border border-[#CFB37F]/45 bg-white p-3.5">
                <div className="flex items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FAF8F4] border border-[#CFB37F]/50 text-[#A76F2E]">
                    <FileUp className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-[#2B1600]">
                      {uploadedFileName
                        ? `${uploadedFileName} (${blockedPincodesCount} PINs)`
                        : blockedPincodesCount > 0
                        ? `${blockedPincodesCount} blocked PIN codes active`
                        : 'Upload CSV'}
                    </p>
                    <p className="text-[0.6875rem] text-[#2B1600]/55">Upload file from your computer.</p>
                  </div>
                </div>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  onChange={handleCsvUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="cursor-pointer rounded-xl border border-[#CFB37F] bg-[#FAF8F4] px-3.5 py-1.5 text-xs font-bold text-[#2B1600] transition-colors hover:bg-[#2B1600] hover:text-[#CFB37F]"
                >
                  Upload
                </button>
              </div>

              <p className="text-[0.6875rem] text-[#2B1600]/60">
                Please make sure that the file you provided is in the right format.{' '}
                <button
                  type="button"
                  onClick={handleDownloadSample}
                  className="cursor-pointer font-bold text-[#A76F2E] underline hover:text-[#2B1600]"
                >
                  Download a sample file.
                </button>
              </p>
            </div>
          </div>

          {/* Drawer Footer */}
          <div className="flex items-center justify-end gap-3 border-t border-[#2B1600]/10 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="cursor-pointer rounded-xl border border-[#2B1600]/15 bg-white px-4 py-2 text-xs font-bold text-[#2B1600] hover:bg-[#FAF8F4]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="cursor-pointer rounded-xl bg-[#2B1600] px-6 py-2 text-xs font-bold text-[#CFB37F] shadow-[-0.1875rem_0.1875rem_0_0_#CFB37F] transition-all hover:-translate-y-0.5 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
