import { DestroyRef, Directive, ElementRef, inject } from '@angular/core';

const FOCUSABLE = 'a[href], button, input, select, textarea, [tabindex]';

/**
 * Keeps Tab inside a modal dialog, and gives focus back to what opened it once it closes. Goes on the element that has
 * `aria-modal="true"`. Where focus starts is the dialog's own choice.
 */
@Directive({
  selector: '[appFocusTrap]',
  host: {
    // On the document: when the focused button gets disabled, focus falls back to the body, outside the dialog.
    '(document:keydown.tab)': 'keepInside($event, false)',
    '(document:keydown.shift.tab)': 'keepInside($event, true)',
  },
})
export class FocusTrap {
  private readonly dialog = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  constructor() {
    // Read now, before the dialog moves focus to its first control.
    const opener = document.activeElement;
    inject(DestroyRef).onDestroy(() => {
      if (opener instanceof HTMLElement && opener.isConnected) {
        opener.focus();
      }
    });
  }

  /** The browser moves focus between two controls of the dialog; this only steps in at the ends, or when it is lost. */
  protected keepInside(event: Event, backwards: boolean): void {
    const controls = Array.from(this.dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
      (control) => control.tabIndex >= 0 && !control.matches(':disabled'),
    );
    const first = controls.at(0);
    const last = controls.at(-1);
    const current = document.activeElement;
    const inside = controls.some((control) => control === current);
    if (inside && current !== (backwards ? first : last)) {
      return;
    }
    event.preventDefault();
    (backwards ? last : first)?.focus();
  }
}
