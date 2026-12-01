import { useRef } from 'react';

export default function OtpPinInput({ digits, onChange, disabled = false }) {
  const refs = useRef([]);

  const handleDigitChange = (index, rawValue) => {
    if (!/^\d*$/.test(rawValue)) return;
    const next = [...digits];
    next[index] = rawValue.slice(-1);
    onChange(next);

    if (rawValue && index < 5) {
      refs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index, e) => {
    if (e.key === 'Backspace' && !digits[index] && index > 0) {
      refs.current[index - 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, 6);
    if (pasted.length === 6) {
      onChange(pasted.split(''));
      refs.current[5]?.focus();
    }
  };

  return (
    <div className="grid grid-cols-6 gap-2 sm:gap-2.5" onPaste={handlePaste}>
      {digits.map((digit, index) => (
        <input
          key={index}
          ref={(el) => {
            refs.current[index] = el;
          }}
          type="text"
          inputMode="numeric"
          maxLength={1}
          disabled={disabled}
          value={digit}
          onChange={(e) => handleDigitChange(index, e.target.value)}
          onKeyDown={(e) => handleKeyDown(index, e)}
          aria-label={`OTP digit ${index + 1}`}
          className="h-12 sm:h-14 w-full rounded-xl border-2 border-[#2B1600]/15 bg-[#FAF8F4] text-center font-mono text-xl font-black text-[#2B1600] outline-none transition-all focus:border-[#CFB37F] focus:bg-white focus:ring-2 focus:ring-[#CFB37F]/30 disabled:opacity-60"
        />
      ))}
    </div>
  );
}
