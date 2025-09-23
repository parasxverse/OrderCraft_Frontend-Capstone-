import { TestBed } from '@angular/core/testing';

import { AdminuserserviceService } from './adminuserservice.service';

describe('AdminuserserviceService', () => {
  let service: AdminuserserviceService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AdminuserserviceService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
