import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { LANGUAGES, Language, LanguageService } from './language.service';

@Component({
  selector: 'app-language-switcher',
  imports: [TranslocoPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      role="group"
      class="inline-flex overflow-hidden rounded-lg bg-fog p-0.5 text-xs font-semibold"
      [attr.aria-label]="'language.label' | transloco"
    >
      @for (language of languages; track language) {
        <button
          type="button"
          class="min-h-11 px-3 uppercase focus-visible:-outline-offset-2"
          [class]="
            languageService.current() === language
              ? 'rounded-md bg-pale text-azure-deep'
              : 'rounded-md text-graphite hover:bg-mist'
          "
          [attr.aria-pressed]="languageService.current() === language"
          [attr.aria-label]="'language.' + language | transloco"
          [attr.lang]="language"
          (click)="select(language)"
        >
          {{ language }}
        </button>
      }
    </div>
  `,
})
export class LanguageSwitcher {
  protected readonly languageService = inject(LanguageService);
  protected readonly languages = LANGUAGES;

  protected select(language: Language): void {
    this.languageService.set(language);
  }
}
