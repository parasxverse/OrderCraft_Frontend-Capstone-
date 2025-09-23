import { TestBed } from '@angular/core/testing';

import { InventorySocketService } from './inventory-socket.service';

describe('InventorySocketService', () => {
  let service: InventorySocketService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(InventorySocketService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
