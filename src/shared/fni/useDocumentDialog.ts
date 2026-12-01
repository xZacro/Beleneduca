import { useEffect, useRef, type KeyboardEvent, type RefObject } from "react";

export function useDocumentDialog(initialFocus?: RefObject<HTMLElement | null>) {
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const fallback = trigger?.closest<HTMLElement>("[data-evidence-focus-fallback]");
    element?.showModal();
    (initialFocus?.current ?? cancelButton.current)?.focus({ preventScroll: true });
    return () => {
      element?.close();
      const target = trigger?.isConnected && !trigger.matches(":disabled") ? trigger : fallback;
      if (target?.isConnected) target.focus({ preventScroll: true });
    };
  }, [initialFocus]);
  return { dialog, cancelButton };
}

export function trapDocumentDialogFocus(event: KeyboardEvent<HTMLDialogElement>) {
  if (event.key !== "Tab") return;
  const items = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("button, textarea, input, select, a[href], summary, [tabindex]"))
    .filter((element) => element.tabIndex >= 0 && !element.matches(":disabled") && !element.closest("[inert]") && element.getClientRects().length > 0 && getComputedStyle(element).visibility !== "hidden");
  const first = items[0];
  const last = items.at(-1);
  if (!first || (event.shiftKey ? document.activeElement === first : document.activeElement === last)) {
    event.preventDefault();
    (event.shiftKey ? last : first)?.focus();
  }
}
