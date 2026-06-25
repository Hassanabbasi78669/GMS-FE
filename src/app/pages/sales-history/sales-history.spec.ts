import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { SalesHistoryPage } from './sales-history';

describe('SalesHistoryPage', () => {
    let fixture: ComponentFixture<SalesHistoryPage>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [SalesHistoryPage],
            providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideNoopAnimations()]
        }).compileComponents();
        fixture = TestBed.createComponent(SalesHistoryPage);
    });

    it('should create', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });
});
