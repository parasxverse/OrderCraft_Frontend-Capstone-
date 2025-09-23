// Lightweight VMs used by the Inventory area

export interface NamedRef {
  id: number;
  name: string;
}

/* ---------- Orders ---------- */
export interface PurchaseOrderItemVM {
  product?: NamedRef | null;
  rawMaterial?: NamedRef | null;
  quantity: number;
  unitPrice?: number;
  cost?: number;
  allocatedQty?: number;
}

export interface OrderItemCheckVM {
  productId?: number;
  name: string;
  required: number;
  allocatedQty?: number;
  onHand: number;
  reserved: number;
  available: number;
  shortage: number;
}

// export interface OrderCheckVM {
//   id: number;
//   status: string;
//   allInStock: boolean;
//   items: OrderItemCheckVM[];
// }
export interface OrderCheckVM {
  id: number;
  status: string;
  items: Array<{
    name: string;
    required: number;
    onHand: number;
    reserved: number;
    available: number;
    allocatedQty: number;
    shortage: number;
  }>;
  allInStock: boolean;
}


// export interface PurchaseOrderItemVM {
//   id: number;
//   productId?: number;
//   name: string;
//   quantity: number;
//   allocatedQty?: number;   // ✅ added
// }

// export interface OrderItemCheckVM {
//   productId?: number;
//   name: string;
//   required: number;
//   allocatedQty?: number;
//   onHand: number;
//   reserved: number;
//   available: number;
//   shortage: number;
// }

// export interface OrderCheckVM {
//   id: number;
//   status: string;
//   allInStock: boolean;
//   items: OrderItemCheckVM[];
// }


export interface PurchaseOrderVM {
  poId?: number;
  status: string;
  orderType: 'CUSTOMER' | 'SUPPLIER' | string;
  paymentStatus: 'PENDING' | 'PAID' | string;
  expectedDeliveryDate?: string | Date | null;
  items: PurchaseOrderItemVM[];
}

/* ---------- Low stock list ---------- */
export interface LowStockVM {
  productId: number;
  name: string;
  available: number;
  reserved: number;
  onHand: number;
  threshold?: number | null;
}

/* ---------- Open production schedules ---------- */
export interface ProductionSchedule {
  id: number;
  product?: NamedRef | null;
  quantity: number;
  startDate?: string | Date | null;
  endDate?: string | Date | null;
}

/* ---------- Product helpers ---------- */
export interface Product {
  id?: number;
  name?: string;
  quantity?: number | null;
  reserved?: number | null;
  reorderPoint?: number | null;
}

/* ---------- Low-stock alerts ---------- */
// export interface LowStockAlert {
//   id: number;
//   product: { id: number; name: string };
//   threshold: number;
//   available: number;
//   triggeredAt: string | Date;
//   lastNotifiedAt?: string | Date | null;
//   acknowledged: boolean;
// }

export interface LowStockAlert {
  id: number;
  product: { id: number; name?: string | null } | null;
  threshold: number;
  available: number;
  triggeredAt?: string | null;
  lastNotifiedAt?: string | null;
  acknowledged: boolean;
  state: 'NEW' | 'SNOOZED' | 'RESOLVED' | string;
  snoozeUntil?: string | null;
}

// (optionally export a tiny helper for UI)
export const alertStateLabel: Record<string, string> = {
  NEW: 'New',
  SNOOZED: 'Snoozed',
  RESOLVED: 'Resolved'
};


/* ---------- Product summary (detail) ---------- */
export interface ProductSummaryVM {
  id: number;
  name: string;
  unitPrice?: number | null;
  onHand: number;
  reserved: number;
  available: number;
  reorderPoint?: number | null;
  categoryId?: number | null;
  categoryName?: string | null;
}

/* ---------- Order-check modal ---------- */
// export interface OrderItemCheckVM {
//   productId: number | null;
//   name: string;
//   required: number;
//   onHand: number;
//   reserved: number;
//   available: number;
//   shortage: number;
// }

// export interface OrderCheckVM {
//   id: number;
//   status: string;
//   items: OrderItemCheckVM[];
//   allInStock: boolean;
// }

/* ---------- NEW: Product list (left pane) ---------- */
export interface ProductListVM {
  id: number;
  name: string;
  onHand: number;
  reserved: number;
  available: number;
  reorderPoint: number | null;
  categoryName?: string | null;
}

// inventory.model.ts
export interface SupplierVM {
  id: number;
  name: string;
  contactName?: string;
  phone?: string;
  email?: string;
  address?: string;
}

