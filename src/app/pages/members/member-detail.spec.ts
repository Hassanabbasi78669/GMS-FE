import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { MemberDetailPage } from './member-detail';

describe('MemberDetailPage', () => {
    let component: MemberDetailPage;
    let fixture: ComponentFixture<MemberDetailPage>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [MemberDetailPage],
            providers: [
                provideHttpClient(),
                provideHttpClientTesting(),
                provideRouter([]),
                provideNoopAnimations()
            ]
        }).compileComponents();

        fixture = TestBed.createComponent(MemberDetailPage);
        component = fixture.componentInstance;
    });

    it('should create', () => {
        expect(component).toBeTruthy();
    });
});
