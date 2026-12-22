
export type ItemVariant = 'Half' | 'Full' | 'Handi Half' | 'Handi Full' | 'Add';

export type FloorType = 'Ground Floor' | '1st Floor' | '2nd Floor';

export interface MenuItem {
  id: string;
  name: string;
  nameMarathi?: string;
  category: string;
  type: 'Veg' | 'Non-Veg';
  variants: {
    variant: ItemVariant;
    price: number;
  }[];
}

export interface OrderItem {
  itemId: string;
  name: string;
  nameMarathi?: string;
  variant: ItemVariant;
  price: number;
  quantity: number;
}

export interface TableOrder {
  id: string;
  items: OrderItem[];
  timestamp: number;
  isPaid: boolean;
}

export interface DailyStats {
  totalRevenue: number;
  totalBills: number;
}

export interface MonthlyFloorBreakdown {
  'Ground Floor': number;
  '1st Floor': number;
  '2nd Floor': number;
  'Takeout / Parcel': number;
  'Special': number;
  'Zomato / Swiggy'?: number;
}

export interface MonthlySaleRecord {
  monthKey: string; // e.g. "2026-07"
  monthName: string; // e.g. "July 2026"
  totalRevenue: number;
  totalBills: number;
  floorBreakdown: MonthlyFloorBreakdown;
  lastUpdated: string;
}

export interface Transaction {
  id: number;
  date: string;
  total: number;
  floor: FloorType | 'Takeout / Parcel' | 'Special' | 'Zomato / Swiggy';
  tableId: string;
  groupId?: number;
  items: { name: string; quantity: number; price?: number; variant?: ItemVariant }[];
}

export enum TableStatus {
  EMPTY = 'EMPTY',
  BUSY = 'BUSY',
}

export const CATEGORIES = ['All', 'Main Course', 'Rice', 'Breads', 'Sides', 'Beverages'];

export const FLOOR_TABLES: Record<FloorType, string[]> = {
  'Ground Floor': ['1', '2', '4', '5', '6', '6.1', '6.2', '7', '8', '9', '10', '11', '11.1', '11.2'],
  '1st Floor': ['101', '102', '103', '104', '105', '106', '107', '108', '109', '110', '111', '112'],
  '2nd Floor': ['201', '202', '203', '204', '205', '206', '207', '208', '209', '210', '211', '212']
};

export const ALL_FLOORS: FloorType[] = ['Ground Floor', '1st Floor', '2nd Floor'];

export const DINING_TABLE_IDS = FLOOR_TABLES['Ground Floor'];

