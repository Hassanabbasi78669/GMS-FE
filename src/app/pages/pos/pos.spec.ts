import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { PosPage } from './pos';

describe('PosPage', () => {
    let fixture: ComponentFixture<PosPage>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [PosPage],
            providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideNoopAnimations()]
        }).compileComponents();
        fixture = TestBed.createComponent(PosPage);
    });

    it('should create', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });
});
