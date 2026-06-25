import { Injectable, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { PrimeNG } from 'primeng/config';
import { PRIMENG_AR, PRIMENG_EN } from '@/app/core/i18n/primeng-locale';

export interface AppLanguage {
    code: string;       // ISO 639-1
    name: string;       // English name
    nativeName: string; // endonym
    flag: string;       // emoji
    dir: 'ltr' | 'rtl';
    /** true once a translation file (public/i18n/<code>.json) ships; others fall back to English. */
    ready: boolean;
}

const STORAGE_KEY = 'gms_lang';

// Most-spoken world languages. Add a public/i18n/<code>.json file and flip `ready` to light one up.
export const APP_LANGUAGES: AppLanguage[] = [
    { code: 'en', name: 'English',    nativeName: 'English',  flag: '🇬🇧', dir: 'ltr', ready: true },
    { code: 'ar', name: 'Arabic',     nativeName: 'العربية',   flag: '🇸🇦', dir: 'rtl', ready: true },
    { code: 'es', name: 'Spanish',    nativeName: 'Español',  flag: '🇪🇸', dir: 'ltr', ready: false },
    { code: 'fr', name: 'French',     nativeName: 'Français', flag: '🇫🇷', dir: 'ltr', ready: false },
    { code: 'de', name: 'German',     nativeName: 'Deutsch',  flag: '🇩🇪', dir: 'ltr', ready: false },
    { code: 'pt', name: 'Portuguese', nativeName: 'Português', flag: '🇵🇹', dir: 'ltr', ready: false },
    { code: 'ru', name: 'Russian',    nativeName: 'Русский',  flag: '🇷🇺', dir: 'ltr', ready: false },
    { code: 'zh', name: 'Chinese',    nativeName: '中文',      flag: '🇨🇳', dir: 'ltr', ready: false },
    { code: 'hi', name: 'Hindi',      nativeName: 'हिन्दी',     flag: '🇮🇳', dir: 'ltr', ready: false },
    { code: 'ur', name: 'Urdu',       nativeName: 'اردو',      flag: '🇵🇰', dir: 'rtl', ready: false },
    { code: 'tr', name: 'Turkish',    nativeName: 'Türkçe',   flag: '🇹🇷', dir: 'ltr', ready: false },
    { code: 'id', name: 'Indonesian', nativeName: 'Indonesia', flag: '🇮🇩', dir: 'ltr', ready: false },
    { code: 'fa', name: 'Persian',    nativeName: 'فارسی',     flag: '🇮🇷', dir: 'rtl', ready: false }
];

@Injectable({ providedIn: 'root' })
export class LanguageService {
    private readonly translate = inject(TranslateService);
    private readonly primeng = inject(PrimeNG);

    readonly languages = APP_LANGUAGES;
    readonly current = signal<AppLanguage>(APP_LANGUAGES[0]);

    /** Call once on app start to apply the saved (or browser) language + text direction. */
    init() {
        const saved = localStorage.getItem(STORAGE_KEY);
        const browser = (navigator.language || 'en').split('-')[0];
        const ready = (c: string) => this.languages.some(l => l.code === c && l.ready);
        const code = (saved && ready(saved)) ? saved : (ready(browser) ? browser : 'en');
        this.use(code);
    }

    use(code: string) {
        // Only languages with a shipped translation file are selectable; others fall back to English.
        const lang = this.languages.find(l => l.code === code && l.ready) ?? this.languages[0];
        this.translate.use(lang.code);
        this.primeng.setTranslation(lang.code === 'ar' ? PRIMENG_AR : PRIMENG_EN);
        this.current.set(lang);
        localStorage.setItem(STORAGE_KEY, lang.code);
        this.applyDirection(lang.dir, lang.code);
    }

    isRtl() { return this.current().dir === 'rtl'; }

    private applyDirection(dir: 'ltr' | 'rtl', code: string) {
        const html = document.documentElement;
        html.setAttribute('dir', dir);
        html.setAttribute('lang', code);
        // class hook for any dir-specific CSS overrides
        html.classList.toggle('app-rtl', dir === 'rtl');
    }
}
