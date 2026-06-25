import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { PopoverModule } from 'primeng/popover';
import { TranslatePipe } from '@ngx-translate/core';
import { LanguageService, AppLanguage } from '@/app/core/services/language.service';

@Component({
    selector: 'app-language-switcher',
    standalone: true,
    imports: [CommonModule, PopoverModule, TranslatePipe],
    template: `
        <button type="button" class="layout-topbar-action" (click)="op.toggle($event)" [title]="'topbar.language' | translate">
            <span class="text-base leading-none">{{ lang.current().flag }}</span>
            <span class="ms-1 text-sm font-medium uppercase">{{ lang.current().code }}</span>
        </button>
        <p-popover #op>
            <div class="w-60 max-w-[90vw]">
                <div class="font-semibold mb-2 px-1">{{ 'topbar.language' | translate }}</div>
                <div class="flex flex-col -mx-1 max-h-80 overflow-auto">
                    @for (l of lang.languages; track l.code) {
                        <button type="button"
                            class="flex items-center gap-3 px-2 py-2 rounded-lg text-start"
                            [class.hover:bg-surface-100]="l.ready"
                            [class.dark:hover:bg-surface-800]="l.ready"
                            [class.bg-primary-50]="l.code === lang.current().code"
                            [class.opacity-50]="!l.ready"
                            [class.cursor-not-allowed]="!l.ready"
                            [disabled]="!l.ready"
                            (click)="select(l, op)">
                            <span class="text-lg leading-none">{{ l.flag }}</span>
                            <span class="flex-1 min-w-0">
                                <span class="block text-sm font-medium">{{ l.nativeName }}</span>
                                <span class="block text-xs text-muted-color">{{ l.name }}</span>
                            </span>
                            @if (l.code === lang.current().code) { <i class="pi pi-check text-primary text-sm"></i> }
                            @else if (!l.ready) { <span class="text-[10px] text-muted-color uppercase">soon</span> }
                        </button>
                    }
                </div>
            </div>
        </p-popover>
    `
})
export class LanguageSwitcher {
    readonly lang = inject(LanguageService);

    select(l: AppLanguage, op: any) {
        if (!l.ready) return;   // "coming soon" — no translation file yet
        this.lang.use(l.code);
        op.hide();
    }
}
