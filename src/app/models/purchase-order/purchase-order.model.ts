export interface PurchaseOrderItem {
  productId: number;
  quantity: number;
  cost: number;
}

export interface PurchaseOrder {
  id?: number;
  supplierId: number;
  userId: number;
  orderDate: string;
  expectedDeliveryDate: string;
  status: string;
  items: PurchaseOrderItem[];
}
