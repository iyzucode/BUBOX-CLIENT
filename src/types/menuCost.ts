/** HPP per porsi (Owner & Super Admin). cost null = belum diisi. */
export interface MenuCost {
  menuId: string;
  menuName: string;
  categoryName: string;
  price: number;
  cost: number | null;
  isActive: boolean;
}

export interface MenuCostItem {
  menuId: string;
  cost: number | null;
}
