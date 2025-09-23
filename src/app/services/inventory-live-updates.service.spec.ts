import { TestBed } from '@angular/core/testing';

import { InventoryLiveUpdatesService } from './inventory-live-updates.service';

describe('InventoryLiveUpdatesService', () => {
  let service: InventoryLiveUpdatesService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(InventoryLiveUpdatesService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
