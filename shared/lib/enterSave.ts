import type { KeyboardEvent } from "react";

/** Fields where Enter means "I'm done": not a checkbox, file picker, etc. */
const TYPED = new Set(["text", "number", "date", "time", "email", "tel", "url", "password"]);

/**
 * Enter in a field saves, on a computer (Martina: "als ik op enter druk op
 * laptop dat ie opslaat"). Put this as onKeyDown on a sheet or dialog, and
 * mark its main button with `data-enter-save`: Enter in one of its fields
 * then presses that button, so it does exactly what a click would.
 *
 * Not on a phone or tablet: there the return key only puts the on-screen
 * keyboard away. Left alone too: a field inside a <form> (the browser
 * submits that itself), a field that handles Enter itself (a pick list),
 * and a textarea (Enter is a new line).
 */
export function saveOnEnter(e: KeyboardEvent<HTMLElement>) {
  if (e.key !== "Enter" || e.defaultPrevented || e.repeat || e.nativeEvent.isComposing) return;
  if (e.shiftKey || e.altKey || e.ctrlKey || e.metaKey) return;
  const field = e.target;
  if (!(field instanceof HTMLInputElement) || field.form || !TYPED.has(field.type)) return;
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  // The save button that belongs to this field: the nearest one around it
  // (sheets underneath the open one stay mounted, hidden).
  for (let scope = field.parentElement; scope; scope = scope.parentElement) {
    const buttons = [...scope.querySelectorAll<HTMLButtonElement>("button[data-enter-save]")].filter(
      (b) => b.offsetParent !== null
    );
    const button = buttons[buttons.length - 1];
    if (button) {
      e.preventDefault();
      if (!button.disabled) button.click();
      return;
    }
    if (scope === e.currentTarget) return;
  }
}
