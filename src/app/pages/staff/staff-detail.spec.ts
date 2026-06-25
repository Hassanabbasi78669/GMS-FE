import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { StaffDetailPage } from './staff-detail';

describe('StaffDetailPage', () => {
    let component: StaffDetailPage;
    let fixture: ComponentFixture<StaffDetailPage>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [StaffDetailPage],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideRouter([]),
                provideNoopAnimations()
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(StaffDetailPage);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
