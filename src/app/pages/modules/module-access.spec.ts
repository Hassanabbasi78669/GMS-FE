import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { ModuleAccessPage } from './module-access';

describe('ModuleAccessPage', () => {
    let component: ModuleAccessPage;
    let fixture: ComponentFixture<ModuleAccessPage>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ModuleAccessPage],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideRouter([]),
                provideNoopAnimations()
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(ModuleAccessPage);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
