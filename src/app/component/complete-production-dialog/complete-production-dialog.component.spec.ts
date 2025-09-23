import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CompleteProductionDialogComponent } from './complete-production-dialog.component';

describe('CompleteProductionDialogComponent', () => {
  let component: CompleteProductionDialogComponent;
  let fixture: ComponentFixture<CompleteProductionDialogComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [CompleteProductionDialogComponent]
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(CompleteProductionDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });
});
