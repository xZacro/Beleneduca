import { useState, type RefObject } from "react";

export default function PasswordField({ id, label, visibilityLabel, value, onChange, onBlur, autoComplete, disabled = false, error, describedBy, inputRef }: {
  id: string;
  label: string;
  visibilityLabel?: string;
  value: string;
  onChange: (value: string) => void;
  onBlur?: () => void;
  autoComplete: "current-password" | "new-password";
  disabled?: boolean;
  error?: string | null;
  describedBy?: string;
  inputRef?: RefObject<HTMLInputElement | null>;
}) {
  const [visible, setVisible] = useState(false);
  const description = [describedBy, error ? `${id}-error` : null].filter(Boolean).join(" ") || undefined;
  return <div className="min-w-0">
    <label htmlFor={id} className="fni-field-label">{label}</label>
    <div className={`mt-1 flex min-w-0 items-stretch rounded-xl border focus-within:ring-2 focus-within:ring-slate-300 ${error ? "border-rose-500" : "border-slate-500"} ${disabled ? "bg-slate-50" : "bg-white"}`}>
      <input ref={inputRef} id={id} name={id} type={visible ? "text" : "password"} value={value} onChange={event => onChange(event.target.value)} onBlur={onBlur} autoComplete={autoComplete}
        disabled={disabled} required aria-invalid={error ? true : undefined} aria-describedby={description} spellCheck={false} autoCapitalize="none"
        className="min-h-11 w-full min-w-0 rounded-l-xl bg-transparent px-3 py-2 text-base text-slate-900 disabled:cursor-not-allowed" />
      <button type="button" disabled={disabled} aria-label={`${visible ? "Ocultar" : "Mostrar"} ${visibilityLabel ?? label.toLocaleLowerCase("es")}`} aria-pressed={visible} aria-controls={id} onClick={() => setVisible(current => !current)}
        className="min-h-11 shrink-0 rounded-r-xl px-3 text-sm font-medium text-slate-700 hover:bg-slate-100 disabled:cursor-not-allowed disabled:text-slate-400">
        {visible ? "Ocultar" : "Mostrar"}
      </button>
    </div>
    {error && <p id={`${id}-error`} className="mt-1 text-sm text-rose-700">{error}</p>}
  </div>;
}
