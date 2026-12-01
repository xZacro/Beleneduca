import { useEffect, useId, useRef, useState } from "react";

type DocumentAction = {
  label: string;
  onSelect: () => void;
  destructive?: boolean;
  disabled?: boolean;
};

export default function DocumentActionsMenu({ fileName, actions, disabled }: {
  fileName: string;
  actions: DocumentAction[];
  disabled?: boolean;
}) {
  const menuId = useId();
  const trigger = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const element = menu.current;
    function dismiss(event: Event) {
      if (event.target instanceof Node && element?.contains(event.target)) return;
      if (element?.matches(":popover-open")) element.hidePopover();
    }
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [open]);

  useEffect(() => {
    if (disabled && menu.current?.matches(":popover-open")) menu.current.hidePopover();
  }, [disabled]);

  function close(restoreFocus = false) {
    if (menu.current?.matches(":popover-open")) menu.current.hidePopover();
    if (restoreFocus) trigger.current?.focus({ preventScroll: true });
  }

  function show(last = false) {
    const element = menu.current;
    const button = trigger.current;
    if (!element || !button || disabled) return;
    if (!element.matches(":popover-open")) element.showPopover();
    const bounds = button.getBoundingClientRect();
    const margin = 8;
    const maxLeft = document.documentElement.clientWidth - element.offsetWidth - margin;
    const below = bounds.bottom + 6;
    const top = below + element.offsetHeight <= window.innerHeight - margin
      ? below : Math.max(margin, bounds.top - element.offsetHeight - 6);
    element.style.left = `${Math.max(margin, Math.min(bounds.right - element.offsetWidth, maxLeft))}px`;
    element.style.top = `${top}px`;
    const items = element.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)");
    (last ? items[items.length - 1] : items[0])?.focus();
  }

  if (!actions.length) return null;

  return (
    <>
      <button
        ref={trigger}
        type="button"
        disabled={disabled}
        popoverTarget={menuId}
        aria-label={`Más acciones para ${fileName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        title="Más acciones"
        className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-700"
        onClick={(event) => {
          event.preventDefault();
          if (menu.current?.matches(":popover-open")) close(true);
          else show();
        }}
        onKeyDown={(event) => {
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            show(event.key === "ArrowUp");
          }
        }}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="currentColor">
          <circle cx="5" cy="12" r="1.8" /><circle cx="12" cy="12" r="1.8" /><circle cx="19" cy="12" r="1.8" />
        </svg>
      </button>
      <div
        ref={menu}
        id={menuId}
        popover="auto"
        role="menu"
        aria-label={`Acciones de ${fileName}`}
        className="fixed inset-auto m-0 max-h-[calc(100dvh_-_1rem)] w-56 max-w-[calc(100vw_-_1rem)] overflow-y-auto rounded-xl border border-slate-200 bg-white p-1 text-slate-800 shadow-lg"
        onToggle={(event) => setOpen(event.newState === "open")}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) close();
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            close(true);
          } else if (event.key === "Tab") {
            close(true);
          } else if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
            event.preventDefault();
            const items = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>("[role=menuitem]:not(:disabled)"));
            const index = items.indexOf(document.activeElement as HTMLButtonElement);
            const next = event.key === "Home" ? 0 : event.key === "End" ? items.length - 1
              : (index + (event.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
            items[next]?.focus();
          }
        }}
      >
        {actions.map((action) => (
          <button
            key={action.label}
            type="button"
            role="menuitem"
            tabIndex={-1}
            disabled={disabled || action.disabled}
            aria-label={`${action.label} ${fileName}`}
            className={`block min-h-11 w-full rounded-lg px-3 py-2.5 text-left text-sm font-medium disabled:opacity-50 focus:outline focus:outline-2 focus:-outline-offset-2 ${action.destructive ? "text-rose-700 hover:bg-rose-50 focus:bg-rose-50 focus:outline-rose-700" : "text-slate-700 hover:bg-slate-100 focus:bg-slate-100 focus:outline-slate-600"}`}
            onClick={() => {
              close(true);
              action.onSelect();
            }}
          >
            {action.label}
          </button>
        ))}
      </div>
    </>
  );
}
