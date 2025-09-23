import { Component, inject } from '@angular/core';
import { MAT_DIALOG_DATA, MatDialogRef } from '@angular/material/dialog';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MaterialModule } from '../../../shared/material.module';


@Component({
  selector: 'app-complete-production-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule, MaterialModule],
  template: `
  <h2 mat-dialog-title>Complete Production</h2>
  <mat-dialog-content>
    <p>Enter Production Schedule ID to complete:</p>
    <mat-form-field appearance="outline" style="width:100%;">
      <mat-label>ProductionSchedule ID</mat-label>
      <input matInput type="number" [(ngModel)]="psId" />
    </mat-form-field>
  </mat-dialog-content>
  <mat-dialog-actions align="end">
    <button mat-button (click)="close()">Cancel</button>
    <button mat-raised-button color="primary" (click)="ok()" [disabled]="!psId">Complete</button>
  </mat-dialog-actions>
  `
})
export class CompleteProductionDialogComponent {
  private ref = inject(MatDialogRef<CompleteProductionDialogComponent>);
  psId?: number;

  close(){ this.ref.close(); }
  ok(){
    if (!this.psId || isNaN(this.psId)) return;
    this.ref.close(this.psId);
  }
}
