import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { ItemsPage } from './items';

describe('ItemsPage', () => {
    let fixture: ComponentFixture<ItemsPage>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [ItemsPage],
            providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideNoopAnimations()]
        }).compileComponents();
        fixture = TestBed.createComponent(ItemsPage);
    });

    it('should create', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });
});
