import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { StockPage } from './stock';

describe('StockPage', () => {
    let fixture: ComponentFixture<StockPage>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [StockPage],
            providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideNoopAnimations()]
        }).compileComponents();
        fixture = TestBed.createComponent(StockPage);
    });

    it('should create', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });
});
