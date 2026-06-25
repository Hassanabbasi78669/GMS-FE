import { Component, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { LanguageService } from '@/app/core/services/language.service';

@Component({
    selector: 'app-root',
    standalone: true,
    imports: [RouterModule],
    template: `<router-outlet></router-outlet>`
})
export class AppComponent {
    private readonly language = inject(LanguageService);
    constructor() {
        // Apply saved/browser language + text direction before the UI renders.
        this.language.init();
    }
}
