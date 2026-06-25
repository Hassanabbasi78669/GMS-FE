import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { ReportsPage } from './reports';

describe('ReportsPage', () => {
    let fixture: ComponentFixture<ReportsPage>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ReportsPage],
            providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideNoopAnimations()]
        }).compileComponents();
        fixture = TestBed.createComponent(ReportsPage);
    });

    it('should create', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });
});
