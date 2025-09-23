import { ComponentFixture, TestBed } from '@angular/core/testing';

import { PoTrackComponent } from './po-track.component';

describe('PoTrackComponent', () => {
  let component: PoTrackComponent;
  let fixture: ComponentFixture<PoTrackComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PoTrackComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(PoTrackComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
