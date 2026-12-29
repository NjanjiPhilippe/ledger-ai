import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { FocusTrap } from './focus-trap';

@Component({
  imports: [FocusTrap],
  template: `
    @if (openerShown()) {
      <button id="opener" type="button" (click)="open.set(true)">Open</button>
    }
    @if (open()) {
      <div role="dialog" aria-modal="true" appFocusTrap>
        <button type="button" disabled>Disabled, first</button>
        <button type="button" tabindex="-1">Skipped, first</button>
        <input id="first" />
        <input id="middle" />
        <button id="last" type="button" [disabled]="saving()">Save</button>
        <button type="button" tabindex="-1">Skipped, last</button>
        <button type="button" disabled>Disabled, last</button>
      </div>
    }
    <button id="behind" type="button">Behind</button>
  `,
})
class Host {
  readonly openerShown = signal(true);
  readonly open = signal(false);
  readonly saving = signal(false);
}

describe('FocusTrap', () => {
  let fixture: ComponentFixture<Host>;

  const get = (id: string) => document.getElementById(id) as HTMLElement;

  /** Presses Tab; true when the directive moved focus itself, false when it left it to the browser. */
  function tab(shiftKey = false): boolean {
    const event = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey,
      bubbles: true,
      cancelable: true,
    });
    (document.activeElement ?? document.body).dispatchEvent(event);
    return event.defaultPrevented;
  }

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await fixture.whenStable();
    get('opener').focus();
    get('opener').click();
    await fixture.whenStable();
  });

  it('wraps from the last control to the first, skipping what Tab cannot reach', () => {
    get('last').focus();

    expect(tab()).toBe(true);
    expect(document.activeElement).toBe(get('first'));
  });

  it('wraps from the first control to the last with Shift+Tab', () => {
    get('first').focus();

    expect(tab(true)).toBe(true);
    expect(document.activeElement).toBe(get('last'));
  });

  it('leaves the moves between two controls to the browser', () => {
    get('middle').focus();

    expect(tab()).toBe(false);
    expect(tab(true)).toBe(false);
  });

  it('brings focus back when the focused button was disabled', async () => {
    get('last').focus();
    fixture.componentInstance.saving.set(true);
    await fixture.whenStable();
    // Browsers drop the focus of a disabled button; jsdom does not.
    get('last').blur();

    expect(tab()).toBe(true);
    expect(document.activeElement).toBe(get('first'));
  });

  it('brings focus back from the page behind', () => {
    get('behind').focus();

    expect(tab(true)).toBe(true);
    expect(document.activeElement).toBe(get('last'));
  });

  it('gives focus back to what opened the dialog', async () => {
    get('first').focus();
    fixture.componentInstance.open.set(false);
    await fixture.whenStable();

    expect(document.activeElement).toBe(get('opener'));
    expect(tab()).toBe(false);
  });

  it('closes quietly when what opened the dialog is gone', async () => {
    fixture.componentInstance.openerShown.set(false);
    await fixture.whenStable();
    fixture.componentInstance.open.set(false);
    await fixture.whenStable();

    expect(document.activeElement).toBe(document.body);
  });
});
