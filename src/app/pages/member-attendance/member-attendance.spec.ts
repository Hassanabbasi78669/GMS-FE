import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { provideNoopAnimations } from '@angular/platform-browser/animations';

import { MemberAttendancePage } from './member-attendance';

describe('MemberAttendancePage', () => {
    let fixture: ComponentFixture<MemberAttendancePage>;

    beforeEach(async () => {
        await TestBed.configureTestingModule({
            imports: [MemberAttendancePage],
            providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]), provideNoopAnimations()]
        }).compileComponents();
        fixture = TestBed.createComponent(MemberAttendancePage);
    });

    it('should create', () => {
        expect(fixture.componentInstance).toBeTruthy();
    });
});
