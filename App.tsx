import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  ShoppingBag, 
  Star, 
  Printer, 
  Plus,
  Minus,
  Trash2,
  TrendingUp,
  Code,
  X,
  Settings,
  Save,
  IndianRupee,
  Keyboard,
  Target,
  History,
  Activity,
  Download,
  Search,
  LayoutDashboard,
  Clock,
  FileText,
  RotateCcw,
  Users,
  Image as ImageIcon,
  RotateCw,
  Building2,
  Layers,
  BarChart3,
  Coins,
  ChevronRight,
  Calendar,
  Lock,
  CheckCircle2,
  ArrowUpRight,
  FileSpreadsheet,
  Eye,
  EyeOff,
  Flame,
  Sparkles,
  UtensilsCrossed,
  Drumstick,
  Fish,
  Egg,
  Sun,
  Moon,
  Bike,
  MousePointerClick,
  AlertTriangle,
  Bluetooth,
  Usb,
  Smartphone,
  HelpCircle,
  Info,
  ExternalLink,
  AlertCircle,
  Check,
  Monitor,
  HardDrive,
  Wifi,
  WifiOff,
  Database,
  ArrowLeft
} from 'lucide-react';

// Thermal Printer Engine for GVM G-8BT3 (80mm / 3-inch)
import { 
  ReceiptPayload,
  isBluetoothSupported,
  isSerialSupported,
  connectBluetoothPrinter,
  printViaBluetooth,
  printViaUsbSerial,
  printViaRawBt,
  printViaSystemDialog,
  getConnectedBluetoothPrinterName,
  disconnectBluetoothPrinter,
  sendTestSlip
} from './utils/thermalPrinter';

// PWA Installation & Local Storage / Cache Memory Utilities
import { usePWAInstall } from './utils/usePWAInstall';
import { getOfflineStorageStatus, precacheAppOffline, StorageStatus } from './utils/offlineStorage';

// Capacitor Imports for Native Functionality
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Capacitor } from '@capacitor/core';

// Custom Minimal Prawn/Shrimp Icon
const PrawnIcon = ({ size = 24, className = "" }: { size?: number; className?: string }) => (
  <svg 
    width={size} 
    height={size} 
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="1.8" 
    strokeLinecap="round" 
    strokeLinejoin="round" 
    className={className}
  >
    <path d="M18 15c-1.5 2.5-4.5 4-7.5 3.5C7 18 4.5 15.5 4 12c-.5-3.5 1-6.5 3.5-8 2.5-1.5 6-1 8 1 1.5 1.5 2 3.5 1.5 5.5" />
    <path d="M12 4.5c1 1.5 1.5 3.5 1 5.5-1 3-3.5 5-6.5 5.5" />
    <path d="M19 12c2 1 3 3 2.5 5-.5 1.5-2 2.5-3.5 2" />
    <circle cx="15.5" cy="6.5" r="1" fill="currentColor" />
    <path d="M16 4.5c2-2 4-2.5 5-2" />
  </svg>
);

import { 
  MenuItem, 
  OrderItem, 
  DailyStats, 
  CATEGORIES, 
  FLOOR_TABLES,
  ALL_FLOORS,
  FloorType,
  Transaction,
  ItemVariant,
  MonthlySaleRecord,
  MonthlyFloorBreakdown
} from './types';
import { 
  subscribeLiveState, 
  updateLiveState, 
  subscribeTransactions, 
  addTransactionToCloud, 
  clearTransactionsCloud,
  ensurePreSavedFinancePurged,
  wipeAllFinanceDataCloud,
  clearLocalFinanceStorage,
  LOCAL_FINANCE_PURGE_KEY,
  subscribeMonthlySales, 
  saveMonthlySaleToCloud, 
  subscribeMenuCatalog, 
  saveMenuCatalogToCloud
} from './firebase';
import { MENU_ITEMS, RESTAURANT_INFO } from './constants';
import NumberPad, { NumberPadMode } from './components/NumberPad';
import TextKeyboard from './components/TextKeyboard';
import Receipt from './components/Receipt';

// Helper to calculate floor for any table ID
export const getFloorForTable = (tableId: string): FloorType | 'Takeout / Parcel' | 'Special' | 'Zomato / Swiggy' => {
  if (tableId === 'PARCEL_GF' || tableId === 'SPECIAL_GF') return 'Ground Floor';
  if (tableId === 'PARCEL_1F' || tableId === 'SPECIAL_1F') return '1st Floor';
  if (tableId === 'PARCEL') return 'Takeout / Parcel';
  if (tableId === 'SPECIAL') return 'Special';
  if (tableId === 'ONLINE' || tableId === 'ZOMATO' || tableId === 'SWIGGY') return 'Zomato / Swiggy';
  if (FLOOR_TABLES['1st Floor'].includes(tableId)) return '1st Floor';
  if (FLOOR_TABLES['2nd Floor'].includes(tableId)) return '2nd Floor';
  return 'Ground Floor';
};

// Combines 1st Floor (incl. 1F Parcel) + 2nd Floor into one Finance Group, keeping Ground Floor (incl. GF Parcel) separate
export const getFinanceGroupForFloor = (floorName: string): string => {
  if (floorName === 'Ground Floor') return 'Ground Floor';
  if (floorName === '1st Floor' || floorName === '2nd Floor' || floorName === '1st & 2nd Floor') {
    return '1st & 2nd Floor';
  }
  if (floorName === 'Special') return 'Special';
  if (floorName === 'Zomato / Swiggy') return 'Zomato / Swiggy';
  return floorName || 'Ground Floor';
};

// ---- BUSINESS & FLOOR FINANCE HUB COMPONENTS ----

const BusinessHubModal = ({ 
  history, 
  monthlySales = {},
  dailyStats,
  onClose, 
  onReset,
  onWipeAllFinance,
  onReprintBill,
  orders 
}: { 
  history: Transaction[], 
  monthlySales?: Record<string, MonthlySaleRecord>,
  dailyStats?: DailyStats,
  onClose: () => void, 
  onReset: () => void,
  onWipeAllFinance?: () => Promise<void>,
  onReprintBill?: (tx: Transaction) => void,
  orders: Record<string, OrderItem[]>
}) => {
  const [activeTab, setActiveTab] = useState<'FINANCE' | 'MONTHLY' | 'HISTORY' | 'TOOLS'>('FINANCE');
  const [historyFloorFilter, setHistoryFloorFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isExporting, setIsExporting] = useState(false);
  const [showWipeConfirm, setShowWipeConfirm] = useState(false);
  const [isWiping, setIsWiping] = useState(false);
  const [wipeDone, setWipeDone] = useState(false);

  // Safely resolve transaction floor (routes PARCEL_GF / SPECIAL_GF -> Ground Floor, PARCEL_1F / SPECIAL_1F -> 1st Floor)
  const resolveTxFloor = (tx: Transaction): string => {
    if (tx.tableId === 'PARCEL_GF' || tx.tableId === 'SPECIAL_GF') return 'Ground Floor';
    if (tx.tableId === 'PARCEL_1F' || tx.tableId === 'SPECIAL_1F') return '1st Floor';
    if (tx.floor) return tx.floor;
    if (tx.tableId) return getFloorForTable(tx.tableId);
    return 'Ground Floor';
  };

  // Safely resolve transaction finance ledger (2 Floor Finances: Ground Floor, and 1st & 2nd Floor Combined)
  const resolveTxFinanceGroup = (tx: Transaction): string => {
    return getFinanceGroupForFloor(resolveTxFloor(tx));
  };

  // Compile monthly records from stored state and live history
  const compiledMonthlyRecords = useMemo(() => {
    const recordsMap: Record<string, MonthlySaleRecord> = {};

    // Copy persistent state
    Object.keys(monthlySales).forEach(k => {
      recordsMap[k] = {
        ...monthlySales[k],
        floorBreakdown: { ...monthlySales[k].floorBreakdown }
      };
    });

    // Merge transactions from history
    history.forEach(tx => {
      const d = new Date(tx.date);
      if (isNaN(d.getTime())) return;
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const monthKey = `${year}-${month}`;
      const monthName = d.toLocaleString('en-IN', { month: 'long', year: 'numeric' });

      if (!recordsMap[monthKey]) {
        recordsMap[monthKey] = {
          monthKey,
          monthName,
          totalRevenue: 0,
          totalBills: 0,
          floorBreakdown: {
            'Ground Floor': 0,
            '1st Floor': 0,
            '2nd Floor': 0,
            'Takeout / Parcel': 0,
            'Special': 0,
            'Zomato / Swiggy': 0
          },
          lastUpdated: tx.date
        };
      }
    });

    // Ensure totals reflect at least the active history
    Object.keys(recordsMap).forEach(mKey => {
      const txsForMonth = history.filter(tx => {
        const d = new Date(tx.date);
        const year = d.getFullYear();
        const month = String(d.getMonth() + 1).padStart(2, '0');
        return `${year}-${month}` === mKey;
      });

      if (txsForMonth.length > 0) {
        const hTotal = txsForMonth.reduce((a, b) => a + b.total, 0);
        const hBills = txsForMonth.length;
        const breakdown: MonthlyFloorBreakdown = {
          'Ground Floor': 0,
          '1st Floor': 0,
          '2nd Floor': 0,
          'Takeout / Parcel': 0,
          'Special': 0,
          'Zomato / Swiggy': 0
        };
        txsForMonth.forEach(tx => {
          const fl = resolveTxFloor(tx) as keyof MonthlyFloorBreakdown;
          if (fl in breakdown) breakdown[fl] += tx.total;
        });

        recordsMap[mKey] = {
          ...recordsMap[mKey],
          totalRevenue: Math.max(recordsMap[mKey].totalRevenue, hTotal),
          totalBills: Math.max(recordsMap[mKey].totalBills, hBills),
          floorBreakdown: {
            'Ground Floor': Math.max(recordsMap[mKey].floorBreakdown['Ground Floor'] || 0, breakdown['Ground Floor']),
            '1st Floor': Math.max(recordsMap[mKey].floorBreakdown['1st Floor'] || 0, breakdown['1st Floor']),
            '2nd Floor': Math.max(recordsMap[mKey].floorBreakdown['2nd Floor'] || 0, breakdown['2nd Floor']),
            'Takeout / Parcel': Math.max(recordsMap[mKey].floorBreakdown['Takeout / Parcel'] || 0, breakdown['Takeout / Parcel']),
            'Special': Math.max(recordsMap[mKey].floorBreakdown['Special'] || 0, breakdown['Special']),
            'Zomato / Swiggy': Math.max(recordsMap[mKey].floorBreakdown['Zomato / Swiggy'] || 0, breakdown['Zomato / Swiggy'] || 0)
          }
        };
      }
    });

    return Object.values(recordsMap).sort((a, b) => b.monthKey.localeCompare(a.monthKey));
  }, [monthlySales, history]);

  const currentNow = new Date();
  const currentMonthKey = `${currentNow.getFullYear()}-${String(currentNow.getMonth() + 1).padStart(2, '0')}`;

  const totalArchivedMonthlyRevenue = useMemo(() => {
    return compiledMonthlyRecords.reduce((sum, record) => sum + record.totalRevenue, 0);
  }, [compiledMonthlyRecords]);

  // Comprehensive 2-ledger floor finance calculations:
  // 1) Ground Floor (incl. Ground Floor Parcel)
  // 2) 1st & 2nd Floor Combined (1st Floor + 1st Floor Parcel + 2nd Floor)
  const financeStats = useMemo(() => {
    const primaryFloors: string[] = ['Ground Floor', '1st & 2nd Floor'];
    const otherChannels: string[] = ['Zomato / Swiggy'];
    const allBuckets: string[] = [...primaryFloors, ...otherChannels];

    const historyRevenue = history.reduce((a, b) => a + Number(b.total || 0), 0);
    const combinedTotalOrders = history.length;
    const combinedTotalRevenue = historyRevenue;
    const combinedAvgCheck = combinedTotalOrders > 0 ? Math.round(combinedTotalRevenue / combinedTotalOrders) : 0;

    const floorMap: Record<string, { revenue: number; bills: number; items: Record<string, number>; busyTables: number }> = {};
    allBuckets.forEach(f => {
      floorMap[f] = { revenue: 0, bills: 0, items: {}, busyTables: 0 };
    });

    // Compute live occupied tables per finance group
    Object.keys(orders).forEach(key => {
      if (orders[key] && orders[key].length > 0) {
        const tableId = key.split('__')[0];
        const fl = getFinanceGroupForFloor(getFloorForTable(tableId));
        if (floorMap[fl]) {
          floorMap[fl].busyTables++;
        }
      }
    });

    // Populate transaction history per finance group
    history.forEach(tx => {
      const fl = resolveTxFinanceGroup(tx);
      if (!floorMap[fl]) {
        floorMap[fl] = { revenue: 0, bills: 0, items: {}, busyTables: 0 };
      }
      floorMap[fl].revenue += Number(tx.total || 0);
      floorMap[fl].bills += 1;

      if (Array.isArray(tx.items)) {
        tx.items.forEach(item => {
          floorMap[fl].items[item.name] = (floorMap[fl].items[item.name] || 0) + Number(item.quantity || 0);
        });
      }
    });

    const buildDetails = (bucketName: string) => {
      const data = floorMap[bucketName] || { revenue: 0, bills: 0, items: {}, busyTables: 0 };
      const avg = data.bills > 0 ? Math.round(data.revenue / data.bills) : 0;
      const percent = combinedTotalRevenue > 0 ? Math.round((data.revenue / combinedTotalRevenue) * 100) : 0;
      const topDishEntry = Object.entries(data.items).sort((a, b) => b[1] - a[1])[0];
      const topDish = topDishEntry ? `${topDishEntry[0]} (${topDishEntry[1]} qty)` : 'No sales yet';

      return {
        floorName: bucketName,
        revenue: data.revenue,
        bills: data.bills,
        avg,
        percent,
        busyTables: data.busyTables,
        topDish
      };
    };

    const floorDetails = primaryFloors.map(buildDetails);
    const channelDetails = otherChannels.map(buildDetails);
    const distributionDetails = [...floorDetails, ...channelDetails.filter(c => c.revenue > 0 || c.bills > 0)];

    return {
      combinedTotalRevenue,
      combinedTotalOrders,
      combinedAvgCheck,
      floorDetails,
      channelDetails,
      distributionDetails
    };
  }, [history, orders, dailyStats]);

  const filteredHistory = useMemo(() => {
    let result = [...history].reverse();
    if (historyFloorFilter !== 'ALL') {
      result = result.filter(tx => resolveTxFinanceGroup(tx) === historyFloorFilter);
    }
    const search = searchQuery.toLowerCase().trim();
    if (search) {
      result = result.filter(tx => 
        tx.id.toString().includes(search) || 
        (tx.tableId && tx.tableId.toString().includes(search)) ||
        tx.items.some(i => i.name.toLowerCase().includes(search))
      );
    }
    return result;
  }, [history, searchQuery, historyFloorFilter]);

  const handleExportCSV = async () => {
    if (history.length === 0) {
      alert("No transaction data available to export.");
      return;
    }
    setIsExporting(true);
    try {
      let csv = "Bill ID,Floor,Table ID,Date,Time,Total,Items Summary\n";
      history.forEach(tx => {
        const d = new Date(tx.date);
        const date = d.toLocaleDateString('en-IN');
        const time = d.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        const items = tx.items.map(i => `${i.quantity}x ${i.name}`).join('; ');
        const floorName = resolveTxFloor(tx);
        const table = tx.tableId || 'N/A';
        csv += `${tx.id},"${floorName}","${table}",${date},${time},${tx.total},"${items}"\n`;
      });
      const fileName = `Ravi_Saoji_Floor_Ledger_${new Date().toISOString().split('T')[0]}.csv`;
      if (Capacitor.isNativePlatform()) {
        await Filesystem.writeFile({
          path: fileName,
          data: csv,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });
      } else {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", fileName);
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error("Export failure:", error);
      alert("Download error. Please check permissions.");
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportMonthlyCSV = async () => {
    if (compiledMonthlyRecords.length === 0) {
      alert("No monthly sales data available to export.");
      return;
    }
    setIsExporting(true);
    try {
      let csv = "Month Key,Month Name,Total Revenue (INR),Total Bills,Ground Floor (incl. GF Parcel & Special),1st & 2nd Floor Combined (incl. 1F Parcel & Special),Zomato / Swiggy,Last Updated\n";
      compiledMonthlyRecords.forEach(rec => {
        const gf = rec.floorBreakdown['Ground Floor'] || 0;
        const f1And2 = (rec.floorBreakdown['1st Floor'] || 0) + (rec.floorBreakdown['2nd Floor'] || 0);
        const online = rec.floorBreakdown['Zomato / Swiggy'] || 0;
        csv += `"${rec.monthKey}","${rec.monthName}",${rec.totalRevenue},${rec.totalBills},${gf},${f1And2},${online},"${rec.lastUpdated || ''}"\n`;
      });

      const fileName = `Ravi_Saoji_Monthly_Sales_Archive_${new Date().toISOString().split('T')[0]}.csv`;
      if (Capacitor.isNativePlatform()) {
        await Filesystem.writeFile({
          path: fileName,
          data: csv,
          directory: Directory.Cache,
          encoding: Encoding.UTF8,
        });
      } else {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.setAttribute("href", url);
        link.setAttribute("download", fileName);
        link.style.display = 'none';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }
    } catch (error) {
      console.error("Monthly export failure:", error);
      alert("Download error. Please check permissions.");
    } finally {
      setIsExporting(false);
    }
  };

  const getFloorBadgeColor = (floorName: string) => {
    switch (floorName) {
      case 'Ground Floor':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case '1st Floor':
      case '1st & 2nd Floor':
        return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case '2nd Floor':
        return 'bg-purple-50 text-purple-700 border-purple-200';
      case 'Takeout / Parcel':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'Zomato / Swiggy':
        return 'bg-orange-50 text-orange-700 border-orange-200';
      default:
        return 'bg-red-50 text-red-700 border-red-200';
    }
  };

  const getFloorBarBg = (floorName: string) => {
    switch (floorName) {
      case 'Ground Floor': return 'bg-emerald-500';
      case '1st Floor':
      case '1st & 2nd Floor': return 'bg-indigo-500';
      case '2nd Floor': return 'bg-purple-500';
      case 'Takeout / Parcel': return 'bg-amber-500';
      case 'Zomato / Swiggy': return 'bg-orange-500';
      default: return 'bg-red-500';
    }
  };

  return (
    <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-950/90 backdrop-blur-2xl p-2 sm:p-4 animate-in fade-in zoom-in-95 duration-300">
      <div className="bg-[#fcfcfd] rounded-2xl sm:rounded-[2rem] shadow-2xl w-full max-w-5xl max-h-[94dvh] overflow-hidden flex flex-col border border-white/20">
        
        {/* Modal Header */}
        <div className="bg-slate-900 text-white px-3 sm:px-6 py-3 sm:py-4 flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-2.5 shrink-0 border-b border-slate-800 z-10 shadow-md">
           <div className="flex items-center justify-between gap-3">
             <div className="flex items-center gap-2.5 sm:gap-4 min-w-0">
               <div className="w-10 h-10 sm:w-12 sm:h-12 bg-orange-500/10 border border-orange-500/20 rounded-xl sm:rounded-2xl flex items-center justify-center shadow-lg shrink-0">
                  <Building2 size={22} className="text-orange-400" />
               </div>
               <div className="min-w-0">
                  <h2 className="font-black text-sm sm:text-lg text-white tracking-tight leading-tight truncate">
                    Floor Finance & Intelligence Hub
                  </h2>
                  <div className="flex items-center gap-2 mt-0.5">
                     <span className="text-[9px] sm:text-[10px] font-bold text-slate-400 uppercase tracking-wider truncate">Multi-Floor Financial Ledger & Analytics</span>
                  </div>
               </div>
             </div>
             <button onClick={onClose} className="lg:hidden w-9 h-9 shrink-0 flex items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-all border border-slate-700">
               <X size={18} />
             </button>
           </div>
           
           <div className="flex items-center gap-2">
              <div className="flex flex-1 lg:flex-initial p-1 bg-slate-800/80 rounded-xl border border-slate-700/50 overflow-x-auto scrollbar-hide gap-1">
                 <button 
                  onClick={() => setActiveTab('FINANCE')} 
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${activeTab === 'FINANCE' ? 'bg-orange-500 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
                 >
                   <IndianRupee size={12} /> Floor Finance
                 </button>
                 <button 
                  onClick={() => setActiveTab('MONTHLY')} 
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${activeTab === 'MONTHLY' ? 'bg-orange-500 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
                 >
                   <Calendar size={12} /> Monthly Sales
                 </button>
                 <button 
                  onClick={() => setActiveTab('HISTORY')} 
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${activeTab === 'HISTORY' ? 'bg-orange-500 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
                 >
                   <History size={12} /> Bills History
                 </button>
                 <button 
                  onClick={() => setActiveTab('TOOLS')} 
                  className={`px-3 py-1.5 rounded-lg text-[9px] font-black uppercase tracking-widest transition-all flex items-center gap-1.5 whitespace-nowrap shrink-0 ${activeTab === 'TOOLS' ? 'bg-orange-500 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
                 >
                   <Settings size={12} /> CSV & Tools
                 </button>
              </div>
              <button onClick={onClose} className="hidden lg:flex w-10 h-10 shrink-0 items-center justify-center bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl transition-all border border-slate-700">
                <X size={20} />
              </button>
           </div>
        </div>

        {/* Modal Content */}
        <div className="flex-1 overflow-y-auto p-3 sm:p-6 scrollbar-hide bg-[#fcfcfd]">
          
          {/* TAB 1: DEDICATED FLOOR FINANCE & COMBINED TOTALS */}
          {activeTab === 'FINANCE' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-2 duration-300">
               
               {/* Combined Total Summary Banner */}
               <div className="bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 p-6 rounded-3xl text-white border border-slate-800 shadow-xl relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-8 opacity-10 pointer-events-none">
                     <Coins size={140} />
                  </div>

                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative z-10">
                     <div>
                        <div className="flex items-center gap-2 mb-1">
                           <span className="px-2.5 py-0.5 bg-orange-500/20 text-orange-300 rounded-full text-[9px] font-black uppercase tracking-widest border border-orange-500/30">
                              Grand Combined Summary
                           </span>
                           <span className="text-slate-400 text-[10px] font-bold">Ground Floor + (1st & 2nd Floor Combined)</span>
                        </div>
                        <h3 className="text-3xl font-black text-white tracking-tight leading-none mt-1 font-mono">
                           ₹{financeStats.combinedTotalRevenue.toLocaleString('en-IN')}
                        </h3>
                        <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-wider">
                          Combined Total Revenue Across All Floors
                        </p>
                     </div>

                     <div className="flex items-center gap-6 bg-slate-800/80 px-5 py-3 rounded-2xl border border-slate-700/60 shadow-inner">
                        <div className="text-center">
                           <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 block mb-0.5">Total Bills</span>
                           <span className="text-lg font-black text-white font-mono">{financeStats.combinedTotalOrders}</span>
                        </div>
                        <div className="h-8 w-px bg-slate-700"></div>
                        <div className="text-center">
                           <span className="text-[8px] font-black uppercase tracking-widest text-slate-400 block mb-0.5">Avg Ticket</span>
                           <span className="text-lg font-black text-green-400 font-mono">₹{financeStats.combinedAvgCheck}</span>
                        </div>
                     </div>
                  </div>

                  {/* Revenue Distribution Gauge Bar */}
                  <div className="mt-6 pt-4 border-t border-slate-800">
                     <div className="flex justify-between items-center text-[9px] font-black uppercase tracking-wider mb-2 text-slate-400">
                        <span>Floor Revenue Distribution Share</span>
                        <span>100% Total Breakdown</span>
                     </div>
                     <div className="h-3 w-full bg-slate-800 rounded-full overflow-hidden flex p-0.5 gap-0.5">
                        {financeStats.distributionDetails.map(f => (
                           f.percent > 0 ? (
                             <div 
                                key={f.floorName} 
                                style={{ width: `${f.percent}%` }}
                                className={`h-full rounded-sm ${getFloorBarBg(f.floorName)} transition-all duration-500`}
                                title={`${f.floorName}: ${f.percent}%`}
                             ></div>
                           ) : null
                        ))}
                     </div>
                     <div className="flex flex-wrap gap-4 mt-3 text-[9px] font-bold">
                        {financeStats.distributionDetails.map(f => (
                          <div key={f.floorName} className="flex items-center gap-1.5">
                             <div className={`w-2.5 h-2.5 rounded-full ${getFloorBarBg(f.floorName)}`}></div>
                             <span className="text-slate-300 font-black">{f.floorName}:</span>
                             <span className="text-white font-mono">₹{f.revenue.toLocaleString('en-IN')} ({f.percent}%)</span>
                          </div>
                        ))}
                     </div>
                  </div>
               </div>

               {/* 2 Floor Financial Ledgers (Ground Floor | 1st & 2nd Floor Combined) */}
               <div>
                  <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-1 mb-4">
                     <h3 className="font-black text-slate-900 text-sm tracking-tight flex items-center gap-2">
                        <Building2 size={18} className="text-orange-500 shrink-0" />
                        Floor Financial Ledgers (2 Separate Ledgers)
                     </h3>
                     <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                       1: Ground Floor • 2: 1st & 2nd Floor Combined
                     </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                     {financeStats.floorDetails.map((f) => (
                        <div 
                          key={f.floorName} 
                          className="bg-white rounded-3xl p-5 border border-slate-200/80 shadow-sm hover:shadow-md transition-all flex flex-col justify-between relative overflow-hidden group"
                        >
                           <div className="flex justify-between items-start mb-4">
                              <div>
                                 <span className={`px-2.5 py-1 rounded-full text-[9px] font-black uppercase tracking-widest border ${getFloorBadgeColor(f.floorName)}`}>
                                    {f.floorName}
                                 </span>
                                 <p className="text-[10px] font-bold text-slate-400 mt-1.5">
                                   {f.floorName === 'Ground Floor'
                                     ? 'Tables 1–11.2 + GF Parcel & Special'
                                     : '1st Floor (incl. 1F Parcel & Special) + 2nd Floor Combined'}
                                 </p>
                                 <h4 className="text-2xl font-black text-slate-900 mt-1.5 font-mono">
                                    ₹{f.revenue.toLocaleString('en-IN')}
                                 </h4>
                              </div>
                              <div className="text-right">
                                 <span className="text-[9px] font-bold text-slate-400 block uppercase">Revenue Share</span>
                                 <span className="text-sm font-black text-slate-800 font-mono">{f.percent}%</span>
                              </div>
                           </div>

                           <div className="grid grid-cols-2 gap-2 my-3 p-3 bg-slate-50 rounded-2xl border border-slate-100">
                              <div>
                                 <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider block">Bills Count</span>
                                 <span className="text-sm font-black text-slate-800 font-mono">{f.bills}</span>
                              </div>
                              <div>
                                 <span className="text-[8px] font-black text-slate-400 uppercase tracking-wider block">Avg Bill</span>
                                 <span className="text-sm font-black text-slate-800 font-mono">₹{f.avg}</span>
                              </div>
                           </div>

                           <div className="space-y-2 pt-2 border-t border-slate-100 text-[10px] font-semibold">
                              <div className="flex justify-between items-center text-slate-600">
                                 <span className="text-slate-400 font-bold uppercase text-[9px]">Active Tables / Parcel Now:</span>
                                 <span className={`px-2 py-0.5 rounded-full font-black text-[9px] ${f.busyTables > 0 ? 'bg-red-50 text-red-600 border border-red-100' : 'bg-slate-100 text-slate-500'}`}>
                                    {f.busyTables} Busy
                                 </span>
                              </div>
                              <div className="flex justify-between items-center text-slate-600 truncate">
                                 <span className="text-slate-400 font-bold uppercase text-[9px] shrink-0 mr-2">Top Item:</span>
                                 <span className="font-bold text-slate-800 truncate">{f.topDish}</span>
                              </div>
                           </div>

                           <button 
                             onClick={() => {
                               setHistoryFloorFilter(f.floorName);
                               setActiveTab('HISTORY');
                             }}
                             className="mt-4 w-full py-2 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl text-[9px] font-black uppercase tracking-widest flex items-center justify-center gap-1 border border-slate-200 transition-colors"
                           >
                             View Floor Ledger <ChevronRight size={12} />
                           </button>
                        </div>
                     ))}
                  </div>

                  {/* Online Order Channel (compact secondary row when used) */}
                  {financeStats.channelDetails.some(c => c.revenue > 0 || c.bills > 0) && (
                    <div className="mt-5">
                      <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest block mb-2">Online Order Channel</span>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        {financeStats.channelDetails.map((c) => (
                          <div key={c.floorName} className="bg-white rounded-2xl p-4 border border-slate-200/80 shadow-sm flex items-center justify-between">
                            <div>
                              <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-widest border ${getFloorBadgeColor(c.floorName)}`}>
                                {c.floorName}
                              </span>
                              <div className="text-lg font-black text-slate-900 font-mono mt-1">₹{c.revenue.toLocaleString('en-IN')}</div>
                              <div className="text-[9px] font-bold text-slate-400">{c.bills} Bills • Avg ₹{c.avg}</div>
                            </div>
                            <button
                              onClick={() => {
                                setHistoryFloorFilter(c.floorName);
                                setActiveTab('HISTORY');
                              }}
                              className="px-3 py-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 rounded-xl text-[9px] font-black uppercase border border-slate-200"
                            >
                              Ledger
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
               </div>
            </div>
          )}

          {/* TAB 2: AUTOMATICALLY SAVED MONTHLY SALES */}
          {activeTab === 'MONTHLY' && (
            <div className="space-y-6 animate-in slide-in-from-bottom-2 duration-300">
               {/* Header Summary Banner */}
               <div className="bg-gradient-to-br from-slate-900 via-slate-850 to-slate-900 text-white p-6 rounded-3xl border border-slate-800 shadow-xl relative overflow-hidden">
                  <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 relative z-10">
                     <div>
                        <div className="flex items-center gap-2 mb-1">
                           <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 rounded-full text-[9px] font-black uppercase tracking-widest border border-emerald-500/30 flex items-center gap-1">
                              <Lock size={10} /> Saved Across Daily Resets
                           </span>
                           <span className="text-slate-400 text-[10px] font-bold">Auto-Persisted Monthly Revenue Archives</span>
                        </div>
                        <h3 className="text-3xl font-black text-white tracking-tight leading-none mt-1 font-mono">
                           ₹{totalArchivedMonthlyRevenue.toLocaleString('en-IN')}
                        </h3>
                        <p className="text-[10px] font-bold text-slate-400 mt-1 uppercase tracking-wider">
                          Total Revenue Saved Across {compiledMonthlyRecords.length} Recorded Month{compiledMonthlyRecords.length !== 1 ? 's' : ''}
                        </p>
                     </div>
                     <div className="flex items-center gap-3">
                        <button 
                          onClick={handleExportMonthlyCSV} 
                          disabled={isExporting}
                          className="px-4 py-3 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl font-black text-[10px] uppercase tracking-widest flex items-center gap-2 shadow-lg transition-all"
                        >
                          <FileSpreadsheet size={16} /> Export All Months CSV
                        </button>
                     </div>
                  </div>
               </div>

               {/* Monthly Cards List */}
               <div className="space-y-4">
                  <div className="flex justify-between items-center px-1">
                     <h4 className="text-xs font-black uppercase tracking-widest text-slate-700 flex items-center gap-1.5">
                        <Calendar size={14} className="text-orange-500" /> Saved Monthly Revenue Logs
                     </h4>
                     <span className="text-[10px] font-bold text-slate-400 uppercase">
                        {compiledMonthlyRecords.length} Month{compiledMonthlyRecords.length !== 1 ? 's' : ''} Saved
                     </span>
                  </div>

                  {compiledMonthlyRecords.length === 0 ? (
                     <div className="bg-white p-12 rounded-3xl border border-slate-100 text-center shadow-sm">
                        <Calendar size={48} className="mx-auto text-slate-300 mb-2" />
                        <h3 className="font-black text-slate-800 text-sm">No Monthly Sales Saved Yet</h3>
                        <p className="text-xs text-slate-400 mt-1 font-bold">When you process transactions, monthly sales totals are automatically saved here permanently.</p>
                     </div>
                  ) : (
                     compiledMonthlyRecords.map((record) => {
                        const isCurrentMonth = record.monthKey === currentMonthKey;
                        const avgCheck = record.totalBills > 0 ? Math.round(record.totalRevenue / record.totalBills) : 0;
                        const monthlyBuckets = [
                          { label: 'Ground Floor', rev: record.floorBreakdown['Ground Floor'] || 0 },
                          { label: '1st & 2nd Floor', rev: (record.floorBreakdown['1st Floor'] || 0) + (record.floorBreakdown['2nd Floor'] || 0) },
                          { label: 'Zomato / Swiggy', rev: record.floorBreakdown['Zomato / Swiggy'] || 0 }
                        ];

                        return (
                           <div key={record.monthKey} className={`bg-white rounded-3xl p-6 border shadow-sm hover:shadow-md transition-all space-y-4 ${isCurrentMonth ? 'border-orange-300 ring-2 ring-orange-400/20' : 'border-slate-100'}`}>
                              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-100">
                                 <div className="flex items-center gap-3">
                                    <div className={`p-3 rounded-2xl ${isCurrentMonth ? 'bg-orange-500 text-white shadow-md' : 'bg-slate-100 text-slate-700'}`}>
                                       <Calendar size={20} />
                                    </div>
                                    <div>
                                       <div className="flex items-center gap-2">
                                          <h3 className="font-black text-slate-900 text-lg tracking-tight">{record.monthName}</h3>
                                          {isCurrentMonth && (
                                             <span className="px-2.5 py-0.5 bg-green-500 text-white font-black text-[8px] uppercase tracking-widest rounded-full animate-pulse">
                                                Active Month
                                             </span>
                                          )}
                                       </div>
                                       <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                          Month Ref: {record.monthKey} • Protected State
                                       </span>
                                    </div>
                                 </div>
                                 
                                 <div className="text-left sm:text-right">
                                    <div className="text-2xl font-black text-slate-900 font-mono">₹{record.totalRevenue.toLocaleString('en-IN')}</div>
                                    <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Total Sales in {record.monthName}</div>
                                 </div>
                              </div>

                              {/* Month Stats Row */}
                              <div className="grid grid-cols-3 gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-100">
                                 <div className="text-center">
                                    <span className="text-[8px] font-black uppercase text-slate-400 block mb-0.5">Total Bills</span>
                                    <span className="text-sm font-black text-slate-800 font-mono">{record.totalBills}</span>
                                 </div>
                                 <div className="text-center border-x border-slate-200">
                                    <span className="text-[8px] font-black uppercase text-slate-400 block mb-0.5">Avg Check</span>
                                    <span className="text-sm font-black text-slate-800 font-mono">₹{avgCheck}</span>
                                 </div>
                                 <div className="text-center">
                                    <span className="text-[8px] font-black uppercase text-slate-400 block mb-0.5">Share of Lifetime</span>
                                    <span className="text-sm font-black text-slate-800 font-mono">
                                       {totalArchivedMonthlyRevenue > 0 ? Math.round((record.totalRevenue / totalArchivedMonthlyRevenue) * 100) : 0}%
                                    </span>
                                 </div>
                              </div>

                              {/* Monthly Floor Breakdown */}
                              <div>
                                 <span className="text-[9px] font-black uppercase tracking-widest text-slate-500 block mb-2">Floor Breakdown for {record.monthName}</span>
                                 <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                                    {monthlyBuckets.map(b => {
                                       const pct = record.totalRevenue > 0 ? Math.round((b.rev / record.totalRevenue) * 100) : 0;
                                       return (
                                          <div key={b.label} className={`p-2.5 rounded-xl border ${getFloorBadgeColor(b.label)}`}>
                                             <span className="text-[8px] font-black uppercase truncate block">{b.label}</span>
                                             <span className="text-xs font-black font-mono block mt-0.5">₹{b.rev.toLocaleString('en-IN')}</span>
                                             <span className="text-[8px] font-bold opacity-80">{pct}% share</span>
                                          </div>
                                       );
                                    })}
                                 </div>
                              </div>
                           </div>
                        );
                     })
                  )}
               </div>
            </div>
          )}

          {/* TAB 3: FLOOR FILTERED BILLS HISTORY */}
          {activeTab === 'HISTORY' && (
            <div className="space-y-4 animate-in slide-in-from-bottom-2 duration-300">
               
               {/* Floor Filters Header */}
               <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-slate-100 shadow-sm">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-hide">
                     <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest mr-2 shrink-0">Filter Floor:</span>
                     {['ALL', 'Ground Floor', '1st & 2nd Floor', 'Zomato / Swiggy'].map(f => (
                        <button
                          key={f}
                          onClick={() => setHistoryFloorFilter(f)}
                          className={`px-3 py-1.5 rounded-xl text-[9px] font-black uppercase tracking-wider transition-all whitespace-nowrap ${historyFloorFilter === f ? 'bg-slate-900 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                        >
                          {f === 'ALL' ? 'All Floors' : f}
                        </button>
                     ))}
                  </div>

                  <div className="flex items-center gap-2 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-100 w-full md:w-64">
                     <Search size={14} className="text-slate-400 shrink-0" />
                     <input 
                       type="text" 
                       placeholder="Search Bill ID or Dish..." 
                       value={searchQuery} 
                       onChange={(e) => setSearchQuery(e.target.value)} 
                       className="w-full bg-transparent border-none outline-none font-bold text-xs text-slate-800" 
                     />
                  </div>
               </div>

               {/* Transactions List: Mobile Cards (no horizontal scroll hiding Re-Print) + Desktop Table */}
               <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
                  {/* Mobile / Compact View */}
                  <div className="md:hidden divide-y divide-slate-100">
                    {filteredHistory.map((tx, txIdx) => {
                      const floorName = resolveTxFloor(tx);
                      const tableLabel =
                        tx.tableId === 'PARCEL_GF'
                          ? 'PARCEL (GF)'
                          : tx.tableId === 'PARCEL_1F'
                          ? 'PARCEL (1F)'
                          : tx.tableId === 'SPECIAL_GF'
                          ? 'SPECIAL (GF)'
                          : tx.tableId === 'SPECIAL_1F'
                          ? 'SPECIAL (1F)'
                          : tx.tableId || 'N/A';
                      return (
                        <div key={`m_${tx.id}_${tx.date}_${txIdx}`} className="p-3.5 space-y-2 hover:bg-slate-50/50 transition-colors">
                          <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0 flex-wrap">
                              <span className="font-black text-slate-900 text-xs font-mono">#{tx.id}</span>
                              <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider border ${getFloorBadgeColor(floorName)}`}>
                                {floorName}
                              </span>
                              <span className="font-bold text-slate-600 text-[10px]">{tableLabel}</span>
                            </div>
                            <span className="font-black text-slate-900 text-sm font-mono shrink-0">₹{tx.total}</span>
                          </div>
                          <div className="flex items-center justify-between gap-3">
                            <p className="text-[10px] text-slate-600 font-bold line-clamp-2 flex-1">
                              {tx.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}
                            </p>
                            {onReprintBill && (
                              <button
                                type="button"
                                onClick={() => onReprintBill(tx)}
                                className="inline-flex items-center gap-1.5 px-3 py-2 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all shadow-sm shrink-0"
                                title="Re-print this bill without adding to sales"
                              >
                                <Printer size={13} /> Re-Print
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Desktop / Tablet View */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left">
                       <thead className="bg-slate-50 text-[8px] font-black text-slate-400 uppercase tracking-widest border-b border-slate-100">
                          <tr>
                             <th className="px-4 py-3">Bill ID</th>
                             <th className="px-4 py-3">Floor</th>
                             <th className="px-4 py-3">Table</th>
                             <th className="px-4 py-3">Dishes Ordered</th>
                             <th className="px-4 py-3 text-right">Amount</th>
                             <th className="px-4 py-3 text-right">Action</th>
                          </tr>
                       </thead>
                       <tbody className="divide-y divide-slate-50">
                          {filteredHistory.map((tx, txIdx) => {
                             const floorName = resolveTxFloor(tx);
                             const tableLabel =
                               tx.tableId === 'PARCEL_GF'
                                 ? 'PARCEL (GF)'
                                 : tx.tableId === 'PARCEL_1F'
                                 ? 'PARCEL (1F)'
                                 : tx.tableId === 'SPECIAL_GF'
                                 ? 'SPECIAL (GF)'
                                 : tx.tableId === 'SPECIAL_1F'
                                 ? 'SPECIAL (1F)'
                                 : tx.tableId || 'N/A';
                             return (
                               <tr key={`${tx.id}_${tx.date}_${txIdx}`} className="hover:bg-slate-50/50 transition-colors">
                                  <td className="px-4 py-3 font-black text-slate-900 text-[11px] font-mono whitespace-nowrap">#{tx.id}</td>
                                  <td className="px-4 py-3 whitespace-nowrap">
                                     <span className={`px-2 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider border ${getFloorBadgeColor(floorName)}`}>
                                        {floorName}
                                     </span>
                                  </td>
                                  <td className="px-4 py-3 font-bold text-slate-700 text-[10px] whitespace-nowrap">
                                     {tableLabel}
                                  </td>
                                  <td className="px-4 py-3 text-[10px] text-slate-600 font-bold truncate max-w-[240px]">
                                     {tx.items.map(i => `${i.quantity}x ${i.name}`).join(', ')}
                                  </td>
                                  <td className="px-4 py-3 text-right font-black text-slate-900 text-xs font-mono whitespace-nowrap">₹{tx.total}</td>
                                  <td className="px-4 py-3 text-right whitespace-nowrap">
                                     {onReprintBill && (
                                       <button
                                         type="button"
                                         onClick={() => onReprintBill(tx)}
                                         className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white rounded-xl text-[9px] font-black uppercase tracking-wider transition-all shadow-sm"
                                         title="Re-print this bill without adding to sales"
                                       >
                                         <Printer size={12} /> Re-Print
                                       </button>
                                     )}
                                  </td>
                               </tr>
                             );
                          })}
                       </tbody>
                    </table>
                  </div>
                  {filteredHistory.length === 0 && (
                     <div className="py-12 text-center opacity-40">
                        <FileText size={36} className="mx-auto mb-2 text-slate-400" />
                        <p className="text-[10px] font-black uppercase tracking-widest text-slate-500">No Bills Found for Selection</p>
                     </div>
                  )}
               </div>
            </div>
          )}

          {/* TAB 4: LEDGER TOOLS & CSV EXPORT */}
          {activeTab === 'TOOLS' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 animate-in slide-in-from-bottom-2 duration-300">
               <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4 hover:shadow-md transition-all group flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center group-hover:rotate-6 transition-transform">
                      {isExporting ? <RotateCcw size={20} className="animate-spin" /> : <Download size={20}/>}
                    </div>
                    <div>
                       <h3 className="font-black text-slate-900 text-sm mb-1">Multi-Floor Ledger CSV</h3>
                       <p className="text-[10px] text-slate-400 font-bold">Export complete billing ledger with floor details for accounting.</p>
                    </div>
                  </div>
                  <button 
                    onClick={handleExportCSV} 
                    disabled={isExporting}
                    className="w-full py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-50 transition-colors"
                  >
                     {isExporting ? 'EXPORTING...' : 'DOWNLOAD LEDGER CSV'}
                  </button>
               </div>

               <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4 hover:shadow-md transition-all group flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center group-hover:rotate-6 transition-transform">
                      {isExporting ? <RotateCcw size={20} className="animate-spin" /> : <FileSpreadsheet size={20}/>}
                    </div>
                    <div>
                       <h3 className="font-black text-slate-900 text-sm mb-1">Monthly Sales Archive CSV</h3>
                       <p className="text-[10px] text-slate-400 font-bold">Export saved monthly revenue logs with per-floor breakdown.</p>
                    </div>
                  </div>
                  <button 
                    onClick={handleExportMonthlyCSV} 
                    disabled={isExporting}
                    className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-black text-[10px] uppercase tracking-widest disabled:opacity-50 transition-colors"
                  >
                     {isExporting ? 'EXPORTING...' : 'DOWNLOAD MONTHLY CSV'}
                  </button>
               </div>

               <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-sm space-y-4 hover:shadow-md transition-all group flex flex-col justify-between">
                  <div className="space-y-4">
                    <div className="w-12 h-12 bg-orange-50 text-orange-600 rounded-xl flex items-center justify-center group-hover:rotate-6 transition-transform"><History size={20}/></div>
                    <div>
                       <h3 className="font-black text-slate-900 text-sm mb-1">Reset Daily Cycle</h3>
                       <p className="text-[10px] text-slate-400 font-bold">Clear daily counter. Monthly sales archives remain safe & protected.</p>
                    </div>
                  </div>
                  <button onClick={onReset} className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white rounded-xl font-black text-[10px] uppercase tracking-widest transition-colors">RESET DAILY COUNTERS</button>
               </div>

               {onWipeAllFinance && (
                 <div className="bg-white p-6 rounded-3xl border border-red-100 shadow-sm space-y-4 hover:shadow-md transition-all group flex flex-col justify-between">
                    <div className="space-y-4">
                      <div className="w-12 h-12 bg-red-50 text-red-600 rounded-xl flex items-center justify-center group-hover:rotate-6 transition-transform"><Trash2 size={20}/></div>
                      <div>
                         <h3 className="font-black text-slate-900 text-sm mb-1">Wipe All Finance Data</h3>
                         <p className="text-[10px] text-slate-400 font-bold">Delete all daily sales, bill history, and monthly archives from cloud & local storage.</p>
                      </div>
                    </div>
                    <button 
                      type="button"
                      disabled={isWiping}
                      onClick={() => {
                        setWipeDone(false);
                        setShowWipeConfirm(true);
                      }} 
                      className="w-full py-3 bg-red-600 hover:bg-red-700 disabled:opacity-50 text-white rounded-xl font-black text-[10px] uppercase tracking-widest transition-colors"
                    >
                      {isWiping ? 'WIPING ALL DATA...' : wipeDone ? 'ALL FINANCE DATA WIPED' : 'WIPE ALL FINANCE DATA'}
                    </button>
                 </div>
               )}
            </div>
          )}
        </div>
      </div>

      {showWipeConfirm && onWipeAllFinance && (
        <div className="fixed inset-0 z-[260] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
          <div className="bg-white p-6 rounded-[2rem] shadow-2xl max-w-sm w-full text-center border-t-4 border-red-600 space-y-4">
            <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
              <Trash2 size={24} />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-900 leading-snug">Wipe All Finance Data?</h2>
              <p className="text-xs text-slate-500 mt-2 font-semibold leading-relaxed">
                This will permanently delete all daily sales, bills history, monthly archives, and active orders across all synced devices.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3 pt-2">
              <button
                type="button"
                disabled={isWiping}
                onClick={() => setShowWipeConfirm(false)}
                className="py-3 px-4 font-black text-xs uppercase tracking-wider bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors active:scale-95 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isWiping}
                onClick={async () => {
                  setIsWiping(true);
                  try {
                    await onWipeAllFinance();
                    setWipeDone(true);
                    setShowWipeConfirm(false);
                  } finally {
                    setIsWiping(false);
                  }
                }}
                className="py-3 px-4 font-black text-xs uppercase tracking-wider bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-md transition-colors active:scale-95 disabled:opacity-50"
              >
                {isWiping ? 'Wiping...' : 'Yes, Wipe All'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

// ---- SETTINGS COMPONENTS ----

const SettingsModal = ({ 
  items, 
  customLogo, 
  onLogoChange, 
  onSave, 
  clearedBackup,
  onUndoClear,
  printerMethod = 'bluetooth',
  onPrinterMethodChange,
  btPrinterName,
  onConnectBluetooth,
  onDisconnectBluetooth,
  onTestPrint,
  initialTab = 'MENU',
  onClose 
}: { 
  items: MenuItem[], 
  customLogo: string | null, 
  onLogoChange: (logo: string | null) => void, 
  onSave: (items: MenuItem[]) => void, 
  clearedBackup?: {
    orders: Record<string, OrderItem[]>;
    dailyStats: DailyStats;
    transactionHistory: Transaction[];
    billNo: number;
    timestamp: string;
  } | null,
  onUndoClear?: () => void,
  printerMethod?: 'bluetooth' | 'usb' | 'rawbt' | 'system',
  onPrinterMethodChange?: (method: 'bluetooth' | 'usb' | 'rawbt' | 'system') => void,
  btPrinterName?: string | null,
  onConnectBluetooth?: () => Promise<void>,
  onDisconnectBluetooth?: () => void,
  onTestPrint?: (method: 'bluetooth' | 'usb' | 'rawbt' | 'system') => Promise<void>,
  initialTab?: 'MENU' | 'RESTORE' | 'PRINTER' | 'INSTALL',
  onClose: () => void 
}) => {
  const [activeTab, setActiveTab] = useState<'MENU' | 'RESTORE' | 'PRINTER' | 'INSTALL'>(initialTab);
  const [testPrintLoading, setTestPrintLoading] = useState(false);
  const [testPrintFeedback, setTestPrintFeedback] = useState<string | null>(null);

  // PWA Install & Offline Storage State
  const { isInstallable, isInstalled, triggerInstall, isWindows, isAndroid } = usePWAInstall();
  const [storageStatus, setStorageStatus] = useState<StorageStatus | null>(null);
  const [precacheLoading, setPrecacheLoading] = useState(false);
  const [precacheMsg, setPrecacheMsg] = useState<string | null>(null);
  const [installFeedback, setInstallFeedback] = useState<string | null>(null);

  useEffect(() => {
    if (activeTab === 'INSTALL') {
      getOfflineStorageStatus().then(setStorageStatus);
    }
  }, [activeTab]);

  const [localItems, setLocalItems] = useState<MenuItem[]>([...items]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<MenuItem | null>(null);
  const [activePad, setActivePad] = useState<{index: number, value: number} | null>(null);
  const [activeKeyboard, setActiveKeyboard] = useState<{field: 'name', value: string} | null>(null);

  const handleEdit = (item: MenuItem) => {
    setEditingId(item.id);
    setEditForm({ ...item, variants: [...item.variants.map(v => ({...v}))] });
  };

  const handleAddNew = () => {
    const newItem: MenuItem = {
      id: 'item_' + Date.now(),
      name: '',
      category: 'Main Course',
      type: 'Veg',
      variants: [{ variant: 'Full', price: 0 }]
    };
    setEditingId(newItem.id);
    setEditForm(newItem);
  };

  const saveItem = () => {
    if (!editForm) return;
    if (!editForm.name.trim()) { alert("Please enter name"); return; }
    const exists = localItems.find(i => i.id === editForm.id);
    if (exists) setLocalItems(localItems.map(i => i.id === editForm.id ? editForm : i));
    else setLocalItems([...localItems, editForm]);
    setEditingId(null);
    setEditForm(null);
  };

  const deleteItem = (id: string, e: React.MouseEvent) => {
    e.stopPropagation(); 
    if (confirm('Delete this item?')) {
      setLocalItems(localItems.filter(i => i.id !== id));
      if (editingId === id) { setEditingId(null); setEditForm(null); }
    }
  };

  const handleVariantChange = (index: number, field: string, value: any) => {
    if (!editForm) return;
    const newVariants = [...editForm.variants];
    newVariants[index] = { ...newVariants[index], [field]: value };
    setEditForm({ ...editForm, variants: newVariants });
  };

  const addVariant = () => {
    if (!editForm) return;
    setEditForm({ ...editForm, variants: [...editForm.variants, { variant: 'Add' as ItemVariant, price: 0 }] });
  };

  const removeVariant = (index: number) => {
    if (!editForm) return;
    if (editForm.variants.length <= 1) return;
    setEditForm({ ...editForm, variants: editForm.variants.filter((_, i) => i !== index) });
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-md p-2 sm:p-4 animate-in fade-in duration-200">
      {activePad && <NumberPad initialValue={activePad.value} itemName={editForm?.name || 'Price'} mode="PRICE_MOD" onAction={(val) => { handleVariantChange(activePad.index, 'price', val); setActivePad(null); }} onCancel={() => setActivePad(null)} />}
      {activeKeyboard && <TextKeyboard initialValue={activeKeyboard.value} title="DISH NAME (ENGLISH)" onConfirm={(val) => { if (editForm) setEditForm({ ...editForm, name: val }); setActiveKeyboard(null); }} onCancel={() => setActiveKeyboard(null)} />}
      
      <div className="bg-white rounded-2xl sm:rounded-[1.5rem] shadow-2xl w-full max-w-3xl max-h-[94dvh] overflow-hidden flex flex-col">
        {/* Top Header with Tab Selector */}
        <div className="bg-slate-900 p-3 sm:p-4 text-white flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-2.5 shrink-0 border-b border-white/10">
           <div className="flex items-center justify-between gap-2">
             <div className="flex items-center gap-2.5 min-w-0">
               <div className="p-2 bg-orange-500 text-white rounded-lg shrink-0"><Settings size={18} /></div>
               <div className="min-w-0">
                 <h2 className="font-black text-sm sm:text-base leading-none truncate">System Settings</h2>
                 <p className="text-[10px] text-slate-400 font-bold mt-0.5 truncate">Ravi Saoji Family Restaurant POS</p>
               </div>
             </div>

             <div className="flex lg:hidden items-center gap-1.5 shrink-0">
               <button onClick={() => { onSave(localItems); onClose(); }} className="px-2.5 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg text-[11px] font-black flex items-center gap-1 shadow-md"><Save size={14} /> SAVE</button>
               <button onClick={onClose} className="p-1.5 bg-white/5 hover:bg-white/10 rounded-lg"><X size={18} /></button>
             </div>
           </div>

           {/* Tab Navigation Controls */}
           <div className="flex bg-slate-800/80 p-1 rounded-xl border border-slate-700 overflow-x-auto scrollbar-hide gap-1">
             <button
               onClick={() => setActiveTab('MENU')}
               className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1 whitespace-nowrap shrink-0 ${activeTab === 'MENU' ? 'bg-orange-500 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
             >
               <UtensilsCrossed size={12} /> Menu
             </button>
             <button
               onClick={() => setActiveTab('INSTALL')}
               className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1 whitespace-nowrap shrink-0 ${activeTab === 'INSTALL' ? 'bg-emerald-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
             >
               <Download size={12} /> Install App
             </button>
             <button
               onClick={() => setActiveTab('PRINTER')}
               className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1 whitespace-nowrap shrink-0 ${activeTab === 'PRINTER' ? 'bg-blue-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
             >
               <Printer size={12} /> G-8BT3 Printer
             </button>
             <button
               onClick={() => setActiveTab('RESTORE')}
               className={`px-2.5 py-1.5 rounded-lg text-xs font-black transition-all flex items-center gap-1 whitespace-nowrap shrink-0 ${activeTab === 'RESTORE' ? 'bg-indigo-600 text-white shadow-md' : 'text-slate-400 hover:text-white'}`}
             >
               <RotateCcw size={12} /> Restore
             </button>
           </div>

           <div className="hidden lg:flex items-center gap-2 shrink-0">
             <button onClick={() => { onSave(localItems); onClose(); }} className="px-4 py-2 bg-green-500 hover:bg-green-600 text-white rounded-lg text-xs font-black flex items-center gap-1.5 shadow-md"><Save size={16} /> SAVE & CLOSE</button>
             <button onClick={onClose} className="p-1.5 bg-white/5 hover:bg-white/10 rounded-lg"><X size={20} /></button>
           </div>
        </div>

        {/* TAB 1: DISH MENU CATALOG */}
        {activeTab === 'MENU' && (
          <div className="flex-1 overflow-hidden flex flex-col md:flex-row bg-gray-50">
            <div className={`w-full md:w-1/3 md:border-r border-gray-200 overflow-y-auto p-3 bg-white ${editForm ? 'hidden md:block' : 'block flex-1 md:flex-none'}`}>
               <div className="mb-4 sm:mb-6 p-3 sm:p-4 bg-orange-50 rounded-2xl border border-orange-100">
                 <div className="relative h-28 sm:aspect-square sm:h-auto bg-white rounded-xl border-2 border-dashed border-orange-200 flex flex-col items-center justify-center overflow-hidden">
                   {customLogo ? (
                     <img src={customLogo} alt="Logo" className="w-full h-full object-contain p-2" />
                   ) : (
                     <div className="text-center p-2">
                       <ImageIcon className="mx-auto text-orange-200 mb-1" size={24} />
                       <p className="text-[8px] font-bold text-orange-300 uppercase">Upload Logo</p>
                     </div>
                   )}
                   <input type="file" accept="image/*" onChange={(e) => { const f = e.target.files?.[0]; if (f) { const r = new FileReader(); r.onloadend = () => onLogoChange(r.result as string); r.readAsDataURL(f); } }} className="absolute inset-0 opacity-0 cursor-pointer" />
                 </div>
               </div>
               <button onClick={handleAddNew} className="w-full mb-3 py-3 bg-orange-50 border-2 border-dashed border-orange-200 text-orange-600 rounded-xl font-black text-xs flex items-center justify-center gap-1.5">+ ADD DISH</button>
               <div className="space-y-2">
                 {localItems.map(item => (
                   <div key={item.id} onClick={() => handleEdit(item)} className={`p-3 rounded-xl border-2 transition-all flex items-center justify-between cursor-pointer ${editingId === item.id ? 'bg-slate-900 border-slate-900 shadow-md' : 'bg-white border-gray-100'}`}>
                      <div className="flex-1 min-w-0 pr-1.5">
                         <h4 className={`font-black text-xs truncate ${editingId === item.id ? 'text-white' : 'text-slate-800'}`}>{item.name || 'New Item'}</h4>
                         <span className={`text-[8px] font-black uppercase px-1 py-0.5 rounded ${editingId === item.id ? 'bg-white/10 text-white' : 'bg-gray-100 text-gray-400'}`}>{item.category}</span>
                      </div>
                      <button onClick={(e) => deleteItem(item.id, e)} className={`p-1.5 rounded-lg ${editingId === item.id ? 'text-red-400' : 'text-red-600 bg-red-50'}`}><Trash2 size={14}/></button>
                   </div>
                 ))}
               </div>
            </div>

            <div className={`w-full md:w-2/3 overflow-y-auto bg-gray-50 p-3 sm:p-4 ${editForm ? 'block flex-1 md:flex-none' : 'hidden md:block'}`}>
               {editForm && (
                 <div className="space-y-4">
                   <button
                     type="button"
                     onClick={() => { setEditForm(null); setEditingId(null); }}
                     className="md:hidden inline-flex items-center gap-1.5 text-xs font-black text-slate-700 bg-white px-3 py-2 rounded-xl border border-gray-200 shadow-sm"
                   >
                     <ArrowLeft size={14} /> Back to Dish List
                   </button>
                   <div className="bg-white p-3.5 sm:p-4 rounded-2xl shadow-sm border border-gray-100 space-y-4">
                      <div className="space-y-3">
                         <div>
                            <label className="block text-[8px] font-black text-slate-400 uppercase tracking-widest mb-1 ml-1">Dish Name (English)</label>
                            <div onClick={() => setActiveKeyboard({ field: 'name', value: editForm.name })} className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl font-black text-sm cursor-pointer flex justify-between items-center group">
                              <span className={editForm.name ? 'text-slate-900' : 'text-gray-300'}>{editForm.name || 'e.g. Mutton'}</span>
                              <Keyboard className="text-gray-300 shrink-0" size={16} />
                            </div>
                         </div>
                         <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <select value={editForm.category} onChange={e => setEditForm({...editForm, category: e.target.value})} className="w-full px-3 py-3 bg-gray-50 border border-gray-100 rounded-xl font-black text-xs appearance-none cursor-pointer">
                                 {CATEGORIES.filter(c => c !== 'All').map(c => <option key={c} value={c}>{c}</option>)}
                            </select>
                            <div className="flex p-0.5 bg-gray-100 rounded-xl h-[44px]">
                               <button onClick={() => setEditForm({...editForm, type: 'Veg'})} className={`flex-1 rounded-lg font-black text-[10px] ${editForm.type === 'Veg' ? 'bg-green-500 text-white shadow-sm' : 'text-slate-400'}`}>VEG</button>
                               <button onClick={() => setEditForm({...editForm, type: 'Non-Veg'})} className={`flex-1 rounded-lg font-black text-[10px] ${editForm.type === 'Non-Veg' ? 'bg-red-500 text-white shadow-sm' : 'text-slate-400'}`}>NON</button>
                            </div>
                         </div>
                      </div>
                   </div>
                   <div className="bg-white p-3.5 sm:p-4 rounded-2xl shadow-sm border border-gray-100">
                      <div className="flex justify-between items-center mb-3">
                         <h3 className="text-[8px] font-black text-slate-400 uppercase ml-1">Variants</h3>
                         <button onClick={addVariant} className="text-[8px] font-black text-blue-600 bg-blue-50 px-2 py-1.5 rounded-lg">+ PORTION</button>
                      </div>
                      <div className="space-y-2">
                         {editForm.variants.map((v, idx) => (
                           <div key={idx} className="flex items-center gap-2 bg-gray-50 p-2.5 sm:p-3 rounded-xl border border-gray-100">
                              <select value={v.variant} onChange={e => handleVariantChange(idx, 'variant', e.target.value)} className="w-24 sm:w-28 bg-white border border-gray-100 px-2 py-2 rounded-lg text-xs font-black">
                                    <option value="Full">Full</option><option value="Half">Half</option><option value="Handi Half">Handi Half</option><option value="Handi Full">Handi Full</option><option value="Add">Add</option>
                              </select>
                              <div onClick={() => setActivePad({index: idx, value: v.price})} className="flex-1 min-w-0 flex items-center justify-between bg-white border border-gray-100 px-3 py-2 rounded-lg cursor-pointer">
                                 <div className="flex items-center gap-1.5"><IndianRupee size={12} className="text-slate-300"/><span className="text-sm font-black text-slate-800">{v.price || '0'}</span></div>
                                 <Keyboard size={14} className="text-slate-200"/>
                              </div>
                              <button onClick={() => removeVariant(idx)} className="p-2 text-slate-300 hover:text-red-500 shrink-0"><Trash2 size={16}/></button>
                           </div>
                         ))}
                      </div>
                   </div>
                   <button onClick={saveItem} className="w-full py-4 bg-slate-900 hover:bg-black text-white rounded-xl font-black text-sm shadow-md flex items-center justify-center gap-2">UPDATE DISH</button>
                 </div>
               )}
            </div>
          </div>
        )}

        {/* TAB 2: UNDO CLEAR & DATA RECOVERY */}
        {activeTab === 'RESTORE' && (
          <div className="flex-1 overflow-y-auto p-3 sm:p-6 bg-slate-50 space-y-5 sm:space-y-6">
            <div className="bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-2.5 border-b border-slate-100 pb-4">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 sm:p-3 bg-indigo-50 text-indigo-600 rounded-2xl shrink-0">
                    <RotateCcw size={24} />
                  </div>
                  <div>
                    <h3 className="font-black text-slate-900 text-sm sm:text-base">Undo Clear & Restore Data</h3>
                    <p className="text-xs text-slate-500 font-bold mt-0.5">
                      Instantly restore all floor sales, bill counts, and active table food orders saved before clicking Clear.
                    </p>
                  </div>
                </div>
                {clearedBackup ? (
                  <div className="bg-emerald-50 text-emerald-700 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border border-emerald-200 flex items-center gap-1 self-start shrink-0">
                    <CheckCircle2 size={12} /> Backup Ready
                  </div>
                ) : (
                  <div className="bg-slate-100 text-slate-500 px-3 py-1 rounded-full text-[10px] font-black uppercase tracking-wider border border-slate-200 self-start shrink-0">
                    No Backup Saved
                  </div>
                )}
              </div>

              {clearedBackup ? (
                <div className="space-y-4">
                  <div className="bg-slate-900 text-white p-3.5 sm:p-4 rounded-2xl space-y-3 shadow-md border border-slate-800">
                    <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2">
                      <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Snapshot Saved At</span>
                      <span className="text-xs font-mono font-bold text-amber-400">{clearedBackup.timestamp}</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-1">
                      <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700">
                        <span className="block text-[8px] font-black uppercase text-slate-400">Cleared Sales</span>
                        <span className="text-lg font-black font-mono text-emerald-400">
                          ₹{(clearedBackup.dailyStats?.totalRevenue || 0).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700">
                        <span className="block text-[8px] font-black uppercase text-slate-400">Cleared Bills</span>
                        <span className="text-lg font-black font-mono text-white">
                          {clearedBackup.dailyStats?.totalBills || 0} Bills
                        </span>
                      </div>
                      <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700">
                        <span className="block text-[8px] font-black uppercase text-slate-400">Saved Table Orders</span>
                        <span className="text-lg font-black font-mono text-amber-400">
                          {Object.keys(clearedBackup.orders || {}).length} Tables
                        </span>
                      </div>
                    </div>

                    {Object.keys(clearedBackup.orders || {}).length > 0 && (
                      <div className="pt-2 border-t border-slate-800">
                        <span className="block text-[9px] font-black uppercase tracking-wider text-slate-400 mb-1.5">
                          Tables with Food Data in Backup:
                        </span>
                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                          {Object.entries(clearedBackup.orders || {}).map(([key, items]) => {
                            const [tableId, group] = key.split('__');
                            const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
                            return (
                              <span key={key} className="px-2 py-1 bg-amber-500/10 border border-amber-500/20 text-amber-300 rounded-lg text-[10px] font-mono font-bold flex items-center gap-1">
                                <UtensilsCrossed size={10} /> Table {tableId} (Group {group}): {itemCount} items
                              </span>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 pt-2">
                    <p className="text-[10px] text-slate-500 font-bold max-w-sm">
                      Restoring will bring back all floor sales, transaction logs, and table food orders directly into active POS state.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        if (onUndoClear) {
                          onUndoClear();
                        }
                      }}
                      className="py-3.5 px-6 bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white rounded-2xl font-black text-xs uppercase tracking-wider shadow-lg shadow-indigo-600/30 flex items-center justify-center gap-2 transition-all active:scale-95"
                    >
                      <RotateCcw size={18} />
                      Undo Clear & Restore All Data
                    </button>
                  </div>
                </div>
              ) : (
                <div className="py-12 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 p-6 space-y-2">
                  <History size={36} className="mx-auto text-slate-300" />
                  <h4 className="text-xs font-black text-slate-700 uppercase tracking-wider">No Cleared Data Backup Found</h4>
                  <p className="text-[11px] text-slate-400 font-bold max-w-md mx-auto leading-relaxed">
                    Whenever you reset daily counters or clear sales, a safety backup snapshot of all floor revenue and table food orders is automatically captured here. You can click "Undo Clear" anytime to bring everything back!
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 4: THERMAL PRINTER (GVM G-8BT3) */}
        {activeTab === 'PRINTER' && (
          <div className="flex-1 overflow-y-auto p-3 sm:p-6 bg-slate-50 space-y-5">
            {/* Print Method Selector */}
            <div className="bg-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider">
                      Preferred Print Output Channel
                    </h4>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-blue-100 text-blue-700 border border-blue-200">
                      GVM G-8BT3 (3-Inch / 80mm)
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400 font-bold mt-0.5">
                    Choose how the Ravi Saoji billing app communicates with your G-8BT3 printer
                  </p>
                </div>

                <div className="sm:text-right">
                  {btPrinterName ? (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-50 text-emerald-700 border border-emerald-300">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      {btPrinterName}
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase bg-slate-100 text-slate-600 border border-slate-200">
                      Ready to Pair
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* 1. Bluetooth Wireless */}
                <div
                  onClick={() => onPrinterMethodChange && onPrinterMethodChange('bluetooth')}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative ${printerMethod === 'bluetooth' ? 'bg-blue-50/60 border-blue-600 ring-2 ring-blue-500/20' : 'bg-slate-50 border-slate-200 hover:border-slate-300'}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-xl ${printerMethod === 'bluetooth' ? 'bg-blue-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                        <Bluetooth size={18} />
                      </div>
                      <div>
                        <div className="font-black text-xs text-slate-900 flex items-center gap-1.5">
                          Bluetooth Wireless
                          <span className="text-[9px] px-1.5 py-0.2 rounded bg-blue-100 text-blue-700 font-bold">Recommended</span>
                        </div>
                        <p className="text-[10px] text-slate-500 font-bold mt-0.5">
                          Direct ESC/POS via Web Bluetooth. Instant print without print dialog.
                        </p>
                      </div>
                    </div>
                    {printerMethod === 'bluetooth' && (
                      <span className="w-5 h-5 rounded-full bg-blue-600 text-white flex items-center justify-center shrink-0">
                        <Check size={12} />
                      </span>
                    )}
                  </div>
                </div>

                {/* 2. USB Cable */}
                <div
                  onClick={() => onPrinterMethodChange && onPrinterMethodChange('usb')}
                  className={`p-4 rounded-2xl border-2 transition-all cursor-pointer relative ${printerMethod === 'usb' ? 'bg-emerald-50/60 border-emerald-600 ring-2 ring-emerald-500/20' : 'bg-slate-50 border-slate-200 hover:border-slate-300'}`}
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className={`p-2 rounded-xl ${printerMethod === 'usb' ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'}`}>
                        <Usb size={18} />
                      </div>
                      <div>
                        <div className="font-black text-xs text-slate-900">USB Cable Connection</div>
                        <p className="text-[10px] text-slate-500 font-bold mt-0.5">
                          Connect printer directly to PC / Laptop or Android phone with OTG cable.
                        </p>
                      </div>
                    </div>
                    {printerMethod === 'usb' && (
                      <span className="w-5 h-5 rounded-full bg-emerald-600 text-white flex items-center justify-center shrink-0">
                        <Check size={12} />
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Buttons: Connect Bluetooth & Test Print */}
              <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      if (onConnectBluetooth) {
                        await onConnectBluetooth();
                      }
                    }}
                    className="py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-blue-600/20 active:scale-95 transition-all"
                  >
                    <Bluetooth size={16} />
                    {btPrinterName ? 'Re-Pair G-8BT3 Bluetooth' : 'Pair / Connect G-8BT3'}
                  </button>

                  {btPrinterName && onDisconnectBluetooth && (
                    <button
                      type="button"
                      onClick={onDisconnectBluetooth}
                      className="py-3 px-3 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl text-xs font-black uppercase tracking-wider"
                    >
                      Disconnect
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={testPrintLoading}
                    onClick={async () => {
                      setTestPrintLoading(true);
                      setTestPrintFeedback(null);
                      if (onTestPrint) {
                        try {
                          await onTestPrint(printerMethod);
                          setTestPrintFeedback('Test slip sent to G-8BT3 successfully!');
                        } catch (err: any) {
                          setTestPrintFeedback(`Test failed: ${err?.message || 'Check printer connection'}`);
                        }
                      }
                      setTestPrintLoading(false);
                    }}
                    className="py-3 px-5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 shadow-md shadow-emerald-600/20 active:scale-95 transition-all disabled:opacity-50"
                  >
                    <Printer size={16} />
                    {testPrintLoading ? 'Printing Test Slip...' : 'Test Print (80mm Slip)'}
                  </button>
                </div>
              </div>

              {testPrintFeedback && (
                <div className={`p-3 rounded-xl text-xs font-bold ${testPrintFeedback.includes('failed') ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'}`}>
                  {testPrintFeedback}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: INSTALL APP (ANDROID & WINDOWS) & OFFLINE LOCAL STORAGE */}
        {activeTab === 'INSTALL' && (
          <div className="flex-1 overflow-y-auto p-3 sm:p-6 bg-slate-50 space-y-5">
            {/* 1. INSTALL APPLICATION CARD */}
            <div className="bg-gradient-to-r from-slate-900 to-slate-800 text-white p-4 sm:p-5 rounded-2xl sm:rounded-3xl border border-slate-700 shadow-md">
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl bg-emerald-500/20 border border-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0">
                    <Download size={24} />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-black text-white text-sm sm:text-base tracking-tight">Install App on This System</h3>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                        PWA Standalone
                      </span>
                    </div>
                    <p className="text-xs text-slate-300 font-bold mt-0.5">
                      Windows Desktop, Laptop & Android Mobile / Tablet Supported
                    </p>
                  </div>
                </div>

                <div className="sm:text-right">
                  {isInstalled ? (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                      <CheckCircle2 size={12} /> Installed as Native App
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-black uppercase bg-blue-500/20 text-blue-300 border border-blue-500/30">
                      Ready to Install
                    </div>
                  )}
                </div>
              </div>

              {/* Install Action or Running Status */}
              <div className="mt-5 pt-4 border-t border-slate-700/70">
                {isInstalled ? (
                  <div className="p-4 bg-emerald-950/50 rounded-2xl border border-emerald-500/40 text-emerald-200 text-xs flex items-center gap-3">
                    <CheckCircle2 size={24} className="text-emerald-400 shrink-0" />
                    <div>
                      <h4 className="font-black uppercase tracking-wider text-white">App is Installed on this Device</h4>
                      <p className="text-[11px] text-emerald-300/90 mt-0.5 font-medium leading-relaxed">
                        Running in standalone mode with complete offline storage. You can launch it directly from your Windows Desktop shortcut or Android Home screen anytime!
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <button
                      type="button"
                      onClick={async () => {
                        setInstallFeedback(null);
                        const res = await triggerInstall();
                        if (res === 'accepted') {
                          setInstallFeedback('App installed successfully on your system!');
                        } else if (res === 'dismissed') {
                          setInstallFeedback('Installation prompt was dismissed.');
                        } else {
                          setInstallFeedback('To complete install on your system, please use the browser address bar icon or follow the guide below.');
                        }
                      }}
                      className="w-full py-4 px-6 bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-600 hover:from-emerald-700 hover:to-teal-700 active:scale-95 text-white font-black text-xs uppercase tracking-wider rounded-2xl shadow-xl shadow-emerald-600/30 flex items-center justify-center gap-2.5 transition-all"
                    >
                      <Download size={18} />
                      Install App on This System (Android & Windows)
                    </button>

                    {installFeedback && (
                      <div className="p-3 bg-slate-800/90 rounded-xl text-xs font-bold text-amber-300 border border-slate-700">
                        {installFeedback}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Guided Installation Steps for Windows & Android */}
            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
              <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                <Monitor size={15} className="text-emerald-600" />
                How to Install & Use Locally on Your Device
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {/* Windows Guide */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-2">
                  <div className="flex items-center gap-2 font-black text-slate-900">
                    <div className="p-1.5 rounded-lg bg-blue-100 text-blue-700">
                      <Monitor size={16} />
                    </div>
                    <span>Windows PC / Laptop</span>
                  </div>
                  <ul className="text-[11px] text-slate-600 space-y-1.5 font-medium leading-relaxed pl-1">
                    <li className="flex items-start gap-1.5">
                      <span className="font-black text-blue-600">1.</span>
                      <span>Click the <strong>Install App</strong> button above, or look for the <strong>Install icon (⊕)</strong> on the right side of Chrome/Edge address bar.</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="font-black text-blue-600">2.</span>
                      <span>Or click browser 3 dots (⋮) ➔ <strong>"Install Ravi Saoji Family Restaurant Billing..."</strong>.</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="font-black text-blue-600">3.</span>
                      <span>Creates a Desktop shortcut & Start Menu entry. Opens in its own window without browser toolbars!</span>
                    </li>
                  </ul>
                </div>

                {/* Android Guide */}
                <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 space-y-2">
                  <div className="flex items-center gap-2 font-black text-slate-900">
                    <div className="p-1.5 rounded-lg bg-emerald-100 text-emerald-700">
                      <Smartphone size={16} />
                    </div>
                    <span>Android Phone / Tablet</span>
                  </div>
                  <ul className="text-[11px] text-slate-600 space-y-1.5 font-medium leading-relaxed pl-1">
                    <li className="flex items-start gap-1.5">
                      <span className="font-black text-emerald-600">1.</span>
                      <span>Tap the <strong>Install App</strong> button above in Chrome.</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="font-black text-emerald-600">2.</span>
                      <span>Or tap Chrome menu (⋮) in the top-right corner ➔ select <strong>"Install app"</strong> or <strong>"Add to Home Screen"</strong>.</span>
                    </li>
                    <li className="flex items-start gap-1.5">
                      <span className="font-black text-emerald-600">3.</span>
                      <span>Adds an app icon to your phone screen and launches in native full-screen mode like an APK!</span>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* 2. LOCAL STORAGE & CACHE MEMORY STATUS CARD */}
            <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                <div>
                  <h4 className="text-xs font-black text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                    <HardDrive size={15} className="text-blue-600" />
                    Local Storage & Cache Memory Engine
                  </h4>
                  <p className="text-[10px] text-slate-400 font-bold mt-0.5">
                    All restaurant data and files are saved directly in your browser memory for 100% offline usage
                  </p>
                </div>
                <div className="flex items-center gap-1 text-[10px] font-black uppercase text-emerald-600 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
                  <Database size={12} /> Local Memory Active
                </div>
              </div>

              {/* Data Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Active Tables</span>
                  <span className="text-base font-black text-slate-900 font-mono">
                    {storageStatus?.ordersCount ?? 0} Tables
                  </span>
                  <span className="text-[8px] text-slate-400 block mt-0.5">Stored in LocalStorage</span>
                </div>

                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Menu Catalog</span>
                  <span className="text-base font-black text-slate-900 font-mono">
                    {storageStatus?.menuItemsCount ?? items.length} Dishes
                  </span>
                  <span className="text-[8px] text-slate-400 block mt-0.5">Stored in LocalStorage</span>
                </div>

                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Saved Receipts</span>
                  <span className="text-base font-black text-slate-900 font-mono">
                    {storageStatus?.historyCount ?? 0} Bills
                  </span>
                  <span className="text-[8px] text-slate-400 block mt-0.5">Stored in LocalStorage</span>
                </div>

                <div className="bg-slate-50 p-3 rounded-2xl border border-slate-200/80">
                  <span className="text-[9px] font-bold text-slate-400 uppercase block">Local Data Used</span>
                  <span className="text-base font-black text-emerald-600 font-mono">
                    {storageStatus?.localStorageKb ?? 0} KB
                  </span>
                  <span className="text-[8px] text-slate-400 block mt-0.5">Instant Offline Access</span>
                </div>
              </div>

              {/* Cache Memory Storage Details */}
              <div className="p-3.5 bg-slate-900 text-white rounded-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 text-xs">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 rounded-xl bg-slate-800 text-amber-400 shrink-0">
                    <Wifi size={16} />
                  </div>
                  <div>
                    <span className="font-bold block text-white text-[11px]">
                      Service Worker Cache Storage: <strong className="text-emerald-400 font-mono">rsb-pos-cache-v3</strong>
                    </span>
                    <span className="text-[10px] text-slate-400 font-medium">
                      Stylesheets, scripts, fonts, and layout are cached for full offline operation.
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={precacheLoading}
                  onClick={async () => {
                    setPrecacheLoading(true);
                    setPrecacheMsg(null);
                    const res = await precacheAppOffline();
                    setPrecacheMsg(res.message);
                    setPrecacheLoading(false);
                    getOfflineStorageStatus().then(setStorageStatus);
                  }}
                  className="py-2.5 px-3.5 bg-emerald-600 hover:bg-emerald-700 active:scale-95 text-white rounded-xl text-[10px] font-black uppercase tracking-wider transition-all disabled:opacity-50 shrink-0 shadow-md"
                >
                  {precacheLoading ? 'Caching...' : 'Pre-cache All Files'}
                </button>
              </div>

              {precacheMsg && (
                <div className="p-3 rounded-xl text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 flex items-center gap-2">
                  <CheckCircle2 size={16} className="text-emerald-600 shrink-0" />
                  <span>{precacheMsg}</span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// ---- MAIN SUB-COMPONENTS ----

const TableRequiredModal = ({ selectedFloor, onClose }: { selectedFloor: string; onClose: () => void }) => {
  return (
    <div className="fixed inset-0 bg-slate-950/75 backdrop-blur-sm z-[100] flex items-center justify-center p-4 animate-fadeIn">
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-3xl max-w-sm w-full p-6 text-center shadow-2xl transform transition-all scale-100">
        <div className="w-16 h-16 bg-amber-500/15 border-2 border-amber-500/30 rounded-full flex items-center justify-center text-amber-600 dark:text-amber-400 mx-auto mb-4 animate-bounce">
          <AlertTriangle size={32} />
        </div>
        <h3 className="text-xl font-black text-slate-900 dark:text-white uppercase tracking-tight mb-2">
          Select Table First
        </h3>
        <p className="text-xs font-bold text-slate-600 dark:text-slate-300 leading-relaxed mb-6">
          You are currently viewing <span className="font-black text-amber-600 dark:text-amber-400 underline">{selectedFloor}</span>. Please click any table on the left sidebar to start adding food items.
        </p>
        <button
          onClick={onClose}
          className="w-full py-3 px-4 bg-amber-500 hover:bg-amber-600 active:scale-95 text-slate-950 font-black text-sm rounded-xl uppercase tracking-wider shadow-lg transition-all"
        >
          OK, Got It!
        </button>
      </div>
    </div>
  );
};

const Sidebar = ({ 
  selectedFloor,
  onSelectFloor,
  activeTableId, 
  onSelectTable, 
  orders, 
  stats, 
  billNo, 
  onClearStatsRequest, 
  onOpenAnalytics, 
  onOpenSettings
}: any) => {
  const [showSales, setShowSales] = useState(false);
  
  const isTableBusy = (id: string) => Object.keys(orders).some(key => key.startsWith(`${id}__`) && orders[key].length > 0);
  
  const getFloorBusyCount = (floor: FloorType) => {
    let count = FLOOR_TABLES[floor].filter(id => isTableBusy(id)).length;
    if (floor === 'Ground Floor') {
      if (isTableBusy('PARCEL_GF')) count++;
      if (isTableBusy('SPECIAL_GF')) count++;
    }
    if (floor === '1st Floor') {
      if (isTableBusy('PARCEL_1F')) count++;
      if (isTableBusy('SPECIAL_1F')) count++;
    }
    return count;
  };

  const currentFloorTables = FLOOR_TABLES[selectedFloor as FloorType] || FLOOR_TABLES['Ground Floor'];
  const floorParcelId = selectedFloor === 'Ground Floor' ? 'PARCEL_GF' : selectedFloor === '1st Floor' ? 'PARCEL_1F' : null;
  const floorSpecialId = selectedFloor === 'Ground Floor' ? 'SPECIAL_GF' : selectedFloor === '1st Floor' ? 'SPECIAL_1F' : null;
  const isFloorParcelBusy = floorParcelId ? isTableBusy(floorParcelId) : false;
  const isFloorParcelActive = floorParcelId ? activeTableId === floorParcelId : false;
  const isFloorSpecialBusy = floorSpecialId ? isTableBusy(floorSpecialId) : false;
  const isFloorSpecialActive = floorSpecialId ? activeTableId === floorSpecialId : false;

  return (
    <div className="w-full md:w-56 lg:w-64 xl:w-72 bg-gray-200 flex flex-col h-full flex-shrink-0 shadow-xl z-30 relative md:border-r border-gray-400">
      
      {/* Top Combined Revenue Display */}
      <div className="p-3 bg-gradient-to-br from-slate-900 via-slate-900 to-slate-950 text-white shadow-xl z-20 border-b border-slate-800">
         <div className="flex justify-between items-start mb-2.5">
            <div className="flex-1">
               <div className="flex items-center gap-1.5">
                  <h3 className="text-[9px] font-black uppercase tracking-widest text-slate-400 flex items-center gap-1">
                     <TrendingUp size={12} className="text-emerald-400" /> All Floors Sales
                  </h3>
                  <button 
                    type="button"
                    onClick={() => setShowSales(!showSales)} 
                    title={showSales ? "Hide Total Sales" : "Show Total Sales"}
                    className="text-slate-400 hover:text-emerald-400 p-1 rounded-md bg-slate-800/60 hover:bg-slate-800 transition-colors inline-flex items-center justify-center border border-slate-700/50"
                  >
                     {showSales ? <EyeOff size={12} /> : <Eye size={12} />}
                  </button>
               </div>
               <p className="text-2xl font-black text-emerald-400 font-mono leading-none mt-1.5 tracking-tight drop-shadow-sm">
                  {showSales ? `₹${(stats?.totalRevenue || 0).toLocaleString('en-IN')}` : '₹ •••••'}
               </p>
               {showSales && Boolean(stats?.activeOrdersTotal && stats.activeOrdersTotal > 0) && (
                 <div className="mt-1 flex items-center gap-1 text-[9px] font-extrabold text-amber-300">
                   <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping"></span>
                   <span>+₹{stats.activeOrdersTotal.toLocaleString('en-IN')} active tables</span>
                 </div>
               )}
            </div>
            <div className="flex flex-row gap-1.5 shrink-0 ml-2">
               <button 
                onClick={onOpenAnalytics} 
                title="Floor Finance & Analytics"
                className="bg-slate-800/90 hover:bg-slate-700 p-2 rounded-xl inline-flex items-center justify-center transition-all border border-slate-700/80 shadow-md text-amber-400 hover:text-amber-300 active:scale-95"
               >
                  <Building2 size={15} />
               </button>
               <button 
                onClick={onOpenSettings} 
                title="Settings & App Install"
                className="bg-slate-800/90 hover:bg-slate-700 p-2 rounded-xl inline-flex items-center justify-center transition-all border border-slate-700/80 shadow-md text-slate-300 hover:text-white active:scale-95"
               >
                  <Settings size={15} />
               </button>
            </div>
         </div>

         {/* Live Cloud Sync Badge */}
         <div className="mb-2 px-2.5 py-1.5 bg-slate-800/80 rounded-xl text-[9px] font-bold text-slate-300 flex items-center justify-between border border-slate-700/60 shadow-inner">
           <span className="truncate text-slate-300 font-semibold">Multi-Device Active</span>
           <span className="text-emerald-400 flex items-center gap-1.5 font-mono uppercase tracking-wider text-[8px] font-black shrink-0 ml-1">
             <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse inline-block shadow-sm shadow-emerald-400/50"></span>
             Live Cloud Sync
           </span>
         </div>

         <div className="grid grid-cols-3 gap-1.5">
            <div className="bg-slate-800/70 rounded-xl p-1.5 text-center border border-slate-700/50 shadow-sm">
               <h3 className="text-[7px] font-bold uppercase tracking-widest text-slate-400 leading-none mb-1">Bills</h3>
               <p className="text-xs font-black text-white font-mono leading-none">{stats.totalBills}</p>
            </div>
            <div className="bg-slate-950 rounded-xl p-1.5 text-center border border-slate-800 ring-1 ring-blue-500/40 shadow-sm">
               <h3 className="text-[7px] font-bold uppercase tracking-widest text-blue-400 leading-none mb-1">Next Bill</h3>
               <p className="text-xs font-black text-white font-mono leading-none">#{billNo}</p>
            </div>
            <button onClick={onClearStatsRequest} className="bg-red-600 hover:bg-red-500 active:scale-95 transition-all rounded-xl text-[8px] font-bold uppercase tracking-widest flex items-center justify-center gap-1 leading-none text-white shadow-md border border-red-500"><Trash2 size={10} /> Clear</button>
         </div>
      </div>

      {/* Zomato/Swiggy Button kept on main bar (Parcel & Special moved inside Ground & 1st Floor) */}
      <div className="p-2 bg-gray-300 border-b border-gray-400 shadow-sm z-10">
        <button onClick={() => onSelectTable('ONLINE')} className={`w-full p-2.5 rounded-xl transition-all duration-200 flex items-center justify-between relative overflow-hidden border-2 ${activeTableId === 'ONLINE' ? 'bg-orange-600 border-orange-800 text-white shadow-inner' : 'bg-orange-100/90 hover:bg-orange-200/80 border-orange-200 text-orange-950'}`}>
          <div className="text-left relative z-10 pl-0.5">
            <h3 className="font-black text-xs tracking-tight leading-tight uppercase">ZOMATO / SWIGGY</h3>
            <p className={`text-[8px] font-bold uppercase tracking-wider mt-0.5 ${activeTableId === 'ONLINE' ? 'text-orange-200' : 'text-orange-600'}`}>Online Delivery</p>
          </div>
          <Bike className={`w-5 h-5 opacity-70 ${activeTableId === 'ONLINE' ? 'text-white' : 'text-orange-600'}`} />
        </button>
      </div>

      {/* Floor Selection Tabs */}
      <div className="p-2 bg-gray-300 border-b border-gray-400">
         <div className="flex justify-between items-center mb-1 px-1">
            <span className="text-[9px] font-black uppercase tracking-widest text-slate-600 flex items-center gap-1">
               <Layers size={10} /> Select Floor
            </span>
            <span className="text-[8px] font-bold text-slate-500 uppercase">
               3 Floors Available
            </span>
         </div>
         
         <div className="grid grid-cols-3 gap-1 bg-gray-200 p-1 rounded-xl border border-gray-400">
            {ALL_FLOORS.map(floor => {
               const busyCount = getFloorBusyCount(floor);
               const isSelected = selectedFloor === floor;
               const shortLabel = floor === 'Ground Floor' ? 'Ground' : floor === '1st Floor' ? '1st Floor' : '2nd Floor';
               return (
                  <button
                    key={floor}
                    onClick={() => onSelectFloor(floor)}
                    className={`py-1.5 rounded-lg text-[9px] font-black uppercase transition-all relative flex flex-col items-center justify-center ${isSelected ? 'bg-slate-900 text-white shadow-sm' : 'text-slate-700 hover:bg-gray-300'}`}
                  >
                     <span>{shortLabel}</span>
                     {busyCount > 0 && (
                        <span className={`text-[7px] px-1 rounded-full font-extrabold ${isSelected ? 'bg-red-500 text-white' : 'bg-red-600 text-white'}`}>
                           {busyCount} busy
                        </span>
                     )}
                  </button>
               );
            })}
         </div>
      </div>

      {/* Dining Tables Grid for Selected Floor */}
      <div className="p-2 flex-1 overflow-y-auto bg-gray-200 relative">
        <div className="flex justify-between items-center mb-1.5 px-1">
           <span className="text-[9px] font-bold text-slate-600 uppercase tracking-wider">
              {selectedFloor} Tables
           </span>
           <span className="text-[8px] font-mono text-slate-500 font-bold">
              {currentFloorTables.length} Tables
           </span>
        </div>

        {/* Separate Parcel & Special Buttons for Ground Floor and 1st Floor ONLY */}
        {floorParcelId && floorSpecialId && (
          <div className="grid grid-cols-2 gap-1.5 mb-2">
            <button
              onClick={() => onSelectTable(floorParcelId)}
              className={`p-2 rounded-xl border-2 transition-all duration-150 flex flex-col justify-between relative overflow-hidden h-14 shadow-sm ${
                isFloorParcelActive
                  ? 'bg-purple-600 border-purple-800 text-white shadow-inner'
                  : isFloorParcelBusy
                  ? 'bg-red-500 border-red-700 text-white animate-pulse'
                  : 'bg-purple-100/90 hover:bg-purple-200/80 border-purple-300 text-purple-950'
              }`}
            >
              <div className="text-left relative z-10 w-full">
                <span className="block font-black text-[11px] tracking-tight leading-none">PARCEL</span>
                <span className={`block text-[7px] font-bold uppercase tracking-wider mt-0.5 ${isFloorParcelActive || isFloorParcelBusy ? 'text-white/85' : 'text-purple-600'}`}>
                  {selectedFloor === 'Ground Floor' ? 'Ground Floor' : '1st Floor'}
                </span>
              </div>
              <div className="flex items-center justify-between w-full mt-1">
                <span className={`text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full ${
                  isFloorParcelActive
                    ? 'bg-white/20 text-white'
                    : isFloorParcelBusy
                    ? 'bg-white text-red-600'
                    : 'bg-purple-200 text-purple-800'
                }`}>
                  {isFloorParcelBusy ? 'BUSY' : isFloorParcelActive ? 'ACTIVE' : 'OPEN'}
                </span>
                <ShoppingBag className={`w-3.5 h-3.5 opacity-50 ${isFloorParcelActive || isFloorParcelBusy ? 'text-white' : 'text-purple-700'}`} />
              </div>
            </button>

            <button
              onClick={() => onSelectTable(floorSpecialId)}
              className={`p-2 rounded-xl border-2 transition-all duration-150 flex flex-col justify-between relative overflow-hidden h-14 shadow-sm ${
                isFloorSpecialActive
                  ? 'bg-red-600 border-red-800 text-white shadow-inner'
                  : isFloorSpecialBusy
                  ? 'bg-red-500 border-red-700 text-white animate-pulse'
                  : 'bg-red-100/90 hover:bg-red-200/80 border-red-300 text-red-950'
              }`}
            >
              <div className="text-left relative z-10 w-full">
                <span className="block font-black text-[11px] tracking-tight leading-none">SPECIAL</span>
                <span className={`block text-[7px] font-mono font-bold mt-0.5 ${isFloorSpecialActive || isFloorSpecialBusy ? 'text-white/90' : 'text-red-600'}`}>
                  ₹400/kg
                </span>
              </div>
              <div className="flex items-center justify-between w-full mt-1">
                <span className={`text-[7px] font-black uppercase px-1.5 py-0.5 rounded-full ${
                  isFloorSpecialActive
                    ? 'bg-white/20 text-white'
                    : isFloorSpecialBusy
                    ? 'bg-white text-red-600'
                    : 'bg-red-200 text-red-800'
                }`}>
                  {isFloorSpecialBusy ? 'BUSY' : isFloorSpecialActive ? 'ACTIVE' : 'OPEN'}
                </span>
                <Star className={`w-3.5 h-3.5 opacity-50 ${isFloorSpecialActive || isFloorSpecialBusy ? 'text-white' : 'text-red-600'}`} />
              </div>
            </button>
          </div>
        )}

        <div className="grid grid-cols-4 sm:grid-cols-5 md:grid-cols-3 gap-2">
          {currentFloorTables.map(id => {
            const busy = isTableBusy(id);
            const isActive = activeTableId === id;
            return <button key={id} onClick={() => onSelectTable(id)} className={`min-h-[54px] aspect-square rounded-xl flex flex-col items-center justify-center border-2 transition-all duration-150 relative shadow-sm ${isActive ? 'bg-blue-600 border-blue-800 text-white shadow-inner transform scale-95 z-10' : busy ? 'bg-red-500 border-red-700 text-white animate-pulse' : 'bg-white border-gray-300 text-gray-700 hover:border-blue-400 hover:shadow-md'}`}>
                <span className={`text-lg font-black leading-none mb-1 ${isActive || busy ? 'text-white' : 'text-slate-800'}`}>{id}</span>
                <span className={`text-[7px] font-black uppercase tracking-tighter ${isActive || busy ? 'text-white/80' : 'text-gray-400'}`}>{busy ? 'BUSY' : 'EMPTY'}</span>
              </button>;
          })}
        </div>
      </div>

      {/* Software Footer */}
      <div className="p-2 text-center bg-gray-300 border-t border-gray-400 relative z-10">
         <div className="flex items-center justify-center gap-1 opacity-60"><Code size={10} className="text-gray-600" /><p className="text-[8px] uppercase text-gray-600 font-bold tracking-widest">Software By</p></div>
         <p className="text-xs font-black text-gray-800 tracking-wider leading-none">{RESTAURANT_INFO.devName}</p>
         <p className="text-[9px] font-mono text-gray-700 font-semibold">{RESTAURANT_INFO.devContact}</p>
      </div>
    </div>
  );
};

const Menu = ({ items, onAddItem, activeOrderItems, onOpenCustomRoti, onOpenExtraAddon, isDarkMode, toggleDarkMode, selectedFloor, activeTableId, onBackToTables }: any) => {
  const [activeCategory, setActiveCategory] = useState('All');
  const filteredItems = activeCategory === 'All' ? items : items.filter((item:any) => item.category === activeCategory);
  const getDisplayName = (item: any) => item.name;
  const activeTableShort = activeTableId === 'PARCEL_GF'
    ? 'PARCEL (GF)'
    : activeTableId === 'PARCEL_1F'
    ? 'PARCEL (1F)'
    : activeTableId === 'SPECIAL_GF'
    ? 'SPECIAL (GF)'
    : activeTableId === 'SPECIAL_1F'
    ? 'SPECIAL (1F)'
    : activeTableId === 'ONLINE'
    ? 'ZOMATO/SWIGGY'
    : activeTableId
    ? `Table ${activeTableId}`
    : 'Pick Table';
  return (
    <div className={`flex-1 flex flex-col h-full overflow-hidden relative transition-colors duration-200 ${isDarkMode ? 'bg-slate-900 text-slate-100' : 'bg-gray-100 text-slate-800'}`}>
      <div className={`px-3 sm:px-5 lg:px-6 py-2 border-b flex justify-between items-center gap-2 shadow-sm z-10 transition-colors ${isDarkMode ? 'bg-slate-900/95 border-slate-800 text-white' : 'bg-white border-gray-200'}`}>
        <div className="flex items-center gap-2 min-w-0">
          <h1 className={`text-base sm:text-xl lg:text-2xl font-black leading-none tracking-tight truncate ${isDarkMode ? 'text-white' : 'text-slate-800'}`}>
            Ravi Saoji <span className="text-orange-500 font-bold text-[11px] sm:text-base lg:text-lg uppercase tracking-wide ml-1 sm:ml-1.5">Family Restaurant</span>
          </h1>
        </div>
        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
             {onBackToTables && (
               <button
                 type="button"
                 onClick={onBackToTables}
                 className={`md:hidden px-2.5 py-1.5 rounded-full text-[10px] font-black uppercase tracking-wider border transition-all active:scale-95 ${
                   activeTableId
                     ? 'bg-blue-600 border-blue-700 text-white shadow-sm'
                     : 'bg-amber-100 border-amber-300 text-amber-800 animate-pulse'
                 }`}
               >
                 {activeTableShort}
               </button>
             )}
             {/* Dark / Light Mode Toggle Button */}
             <button 
               onClick={toggleDarkMode} 
               title={isDarkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
               className={`flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border transition-all active:scale-95 shadow-sm ${
                 isDarkMode 
                   ? 'bg-slate-800 hover:bg-slate-700 border-slate-700 text-amber-300' 
                   : 'bg-amber-50 hover:bg-amber-100 border-amber-200 text-amber-800'
               }`}
             >
               {isDarkMode ? <Sun size={16} className="text-amber-400" /> : <Moon size={16} className="text-amber-600" />}
               <span className="text-xs font-bold uppercase tracking-wider hidden sm:inline">
                 {isDarkMode ? 'Light' : 'Dark'}
               </span>
             </button>
        </div>
      </div>

      <div className={`px-3 sm:px-6 pt-1.5 pb-2 overflow-x-auto whitespace-nowrap scrollbar-hide transition-colors ${isDarkMode ? 'bg-slate-900 border-b border-slate-800/60' : 'bg-gray-100'}`}>
        <div className="flex space-x-2">
          {CATEGORIES.map(cat => (
            <button 
              key={cat} 
              onClick={() => { setActiveCategory(cat); }} 
              className={`px-3.5 sm:px-4 py-1.5 rounded-full text-xs sm:text-sm font-medium transition-all shrink-0 ${
                activeCategory === cat 
                  ? (isDarkMode ? 'bg-amber-500 text-slate-950 font-black shadow-md' : 'bg-slate-800 text-white shadow-md')
                  : (isDarkMode ? 'bg-slate-800 text-slate-300 border border-slate-700 hover:bg-slate-700' : 'bg-white text-gray-600 border border-gray-200 hover:bg-gray-50')
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto p-3 sm:p-4 lg:p-6">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5 gap-2.5 sm:gap-3.5 lg:gap-4">
          {filteredItems.map((item:any) => {
             const displayName = getDisplayName(item);
             if (item.id === 'roti') {
               return (
                 <div key={item.id} className={`rounded-xl p-3 shadow-sm border flex flex-col h-full ring-1 ${
                   isDarkMode ? 'bg-amber-950/30 border-amber-900/60 ring-amber-800/40' : 'bg-amber-50 border-amber-100 ring-amber-200'
                 }`}>
                   <div className="flex justify-between items-start mb-2">
                     <h3 className={`font-bold leading-tight ${isDarkMode ? 'text-amber-100' : 'text-gray-800'}`}>{displayName}</h3>
                     <div className="w-2.5 h-2.5 rounded-full bg-green-500" />
                   </div>
                   <div className="mt-auto">
                     <span className={`text-[10px] font-bold uppercase ${isDarkMode ? 'text-amber-400' : 'text-amber-600'}`}>Breads</span>
                     <div className="mt-2 grid grid-cols-2 gap-2">
                       <button onClick={() => { onOpenCustomRoti(activeOrderItems.find((i:any) => i.itemId === 'roti')?.quantity || 0); }} className={`py-1.5 px-2 rounded text-center border text-[10px] font-bold ${
                         isDarkMode ? 'bg-slate-800 border-amber-700/60 text-amber-300 hover:bg-slate-700' : 'bg-white border-amber-200 text-amber-800 hover:bg-amber-100'
                       }`}>CUSTOM</button>
                       <button onClick={() => { onAddItem(item, 'Add', item.variants[0].price); }} className="py-1.5 px-2 rounded text-center bg-amber-500 hover:bg-amber-600 text-slate-950 font-black text-[10px]">
                         +1 ROTI
                       </button>
                     </div>
                   </div>
                 </div>
               );
             }
             if (item.id === 'special_kg') {
                return (
                  <div key={item.id} className={`rounded-xl p-3 shadow-sm border flex flex-col h-full ring-1 ${
                    isDarkMode ? 'bg-red-950/30 border-red-900/60 ring-red-800/40' : 'bg-red-50 border-red-100 ring-red-200'
                  }`}>
                    <div className="flex justify-between items-start mb-2">
                      <h3 className={`font-bold leading-tight ${isDarkMode ? 'text-red-200' : 'text-red-900'}`}>{displayName}</h3>
                      <div className="w-2.5 h-2.5 rounded-full bg-red-600" />
                    </div>
                    <div className="mt-auto">
                      <span className={`text-[10px] font-bold uppercase ${isDarkMode ? 'text-red-400' : 'text-red-400'}`}>Special</span>
                      <button onClick={() => { onAddItem(item, 'Add', 400); }} className="mt-2 w-full py-2.5 px-2 rounded bg-red-600 hover:bg-red-700 text-white font-bold text-sm">₹400 / KG</button>
                    </div>
                  </div>
                );
             }
             if (item.id === 'extra_addon') {
                return (
                  <div key={item.id} className={`rounded-xl p-3 shadow-sm border flex flex-col h-full ring-1 ${
                    isDarkMode ? 'bg-slate-800/80 border-slate-700 ring-slate-700' : 'bg-gray-50 border-gray-100 ring-gray-200'
                  }`}>
                    <div className="flex justify-between items-start mb-2">
                      <h3 className={`font-bold leading-tight ${isDarkMode ? 'text-slate-100' : 'text-gray-800'}`}>{displayName}</h3>
                      <div className="w-2.5 h-2.5 rounded-full bg-gray-400" />
                    </div>
                    <div className="mt-auto">
                      <span className="text-[10px] font-bold text-gray-400 uppercase">Misc</span>
                      <button onClick={() => { onOpenExtraAddon(); }} className={`mt-2 w-full py-2.5 px-2 rounded font-black text-xs uppercase tracking-widest flex items-center justify-center gap-2 ${
                        isDarkMode ? 'bg-amber-500 hover:bg-amber-600 text-slate-950' : 'bg-slate-700 hover:bg-slate-800 text-white'
                      }`}><Keyboard size={14} /> Custom Add</button>
                    </div>
                  </div>
                );
             }
             return (
               <div key={item.id} className={`rounded-xl p-3 shadow-sm border flex flex-col h-full transition-all ${
                 isDarkMode 
                   ? 'bg-slate-800 border-slate-700/80 hover:border-slate-600 hover:shadow-md' 
                   : 'bg-white border-gray-100 hover:shadow-md'
               }`}>
                 <div className="flex justify-between items-start mb-2">
                   <h3 className={`font-bold leading-tight ${isDarkMode ? 'text-slate-100' : 'text-gray-800'}`}>{displayName}</h3>
                   <div className={`w-2.5 h-2.5 rounded-full mt-1 ${item.type === 'Veg' ? 'bg-green-500' : 'bg-red-500'}`} />
                 </div>
                 <div className="mt-auto">
                   <span className={`text-[10px] font-bold uppercase tracking-wide ${isDarkMode ? 'text-slate-400' : 'text-gray-400'}`}>{item.category}</span>
                   <div className="mt-2 grid grid-cols-2 gap-2">
                     {item.variants.map((v: any, idx: number) => (
                       <button 
                         key={idx} 
                         onClick={() => { onAddItem(item, v.variant, v.price); }} 
                         className={`py-1.5 px-2 rounded text-center transition-colors active:scale-95 flex flex-col items-center justify-center ${
                           v.variant === 'Full' || v.variant === 'Handi Full' || v.variant === 'Add' 
                             ? 'bg-orange-500 hover:bg-orange-600 text-white' 
                             : (isDarkMode ? 'bg-slate-700 hover:bg-slate-600 text-slate-200' : 'bg-gray-100 hover:bg-gray-200 text-gray-800')
                         }`}
                       >
                         <span className="text-[10px] opacity-90 uppercase font-semibold">{v.variant}</span>
                         <span className="font-bold text-sm">₹{v.price}</span>
                       </button>
                     ))}
                   </div>
                 </div>
               </div>
             );
          })}
        </div>
      </div>
    </div>
  );
};

const BillPanel = ({ tableId, activeGroupId, onChangeGroup, onAddGroup, items, onUpdateQuantity, onCheckout, total, existingGroups, isDarkMode, onBackToMenu, onBackToTables }: any) => {
  const currentFloor = getFloorForTable(tableId);

  if (!tableId) {
    return (
      <div className={`w-full md:w-64 lg:w-72 xl:w-80 md:border-l flex flex-col h-full shadow-xl z-20 transition-colors ${
        isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-gray-200 text-slate-800'
      }`}>
        <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
          <div className="w-14 h-14 rounded-full bg-amber-500/15 border-2 border-amber-500/40 flex items-center justify-center text-amber-500 mb-3 animate-pulse shadow-sm">
            <MousePointerClick size={28} />
          </div>
          <h3 className="font-black text-slate-800 dark:text-slate-200 text-sm uppercase tracking-wider">No Table Selected</h3>
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400 mt-1 max-w-[240px] leading-relaxed">
            Please click any table to open its bill and start ordering food.
          </p>
          {onBackToTables && (
            <button
              type="button"
              onClick={onBackToTables}
              className="md:hidden mt-4 px-4 py-2.5 bg-amber-500 hover:bg-amber-600 text-slate-950 rounded-xl font-black text-xs uppercase tracking-wider shadow-md"
            >
              Select Table
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className={`w-full md:w-64 lg:w-72 xl:w-80 md:border-l flex flex-col h-full shadow-xl z-20 transition-colors ${
      isDarkMode ? 'bg-slate-900 border-slate-800 text-white' : 'bg-white border-gray-200 text-slate-800'
    }`}>
      <div className={`p-3.5 sm:p-4 border-b ${isDarkMode ? 'bg-purple-950/40 border-purple-900/50' : 'bg-purple-50 border-purple-100'}`}>
        <div className="flex justify-between items-center mb-1">
           <div>
              <h2 className={`font-bold flex items-center gap-2 text-sm ${isDarkMode ? 'text-purple-300' : 'text-purple-900'}`}>
                 {tableId === 'PARCEL_GF'
                   ? 'Ground Floor Parcel'
                   : tableId === 'PARCEL_1F'
                   ? '1st Floor Parcel'
                   : tableId === 'SPECIAL_GF'
                   ? 'Ground Floor Special'
                   : tableId === 'SPECIAL_1F'
                   ? '1st Floor Special'
                   : tableId === 'PARCEL'
                   ? 'Takeout Parcel'
                   : tableId === 'SPECIAL'
                   ? 'Special Order'
                   : tableId === 'ONLINE' || tableId === 'ZOMATO'
                   ? 'Zomato / Swiggy Order'
                   : `Table ${tableId}`}
              </h2>
              <span className={`text-[9px] font-black uppercase tracking-wider block ${isDarkMode ? 'text-purple-400' : 'text-purple-600'}`}>
                 {currentFloor}
              </span>
           </div>
           <div className={`px-2 py-1 rounded border text-[10px] font-bold ${
             isDarkMode ? 'bg-slate-800 border-purple-800 text-purple-300' : 'bg-white border-purple-200 text-purple-800'
           }`}>
              {items.length} Items
           </div>
        </div>
        <div className="flex gap-1 overflow-x-auto pb-1 mt-2 scrollbar-hide">
          {existingGroups.map((groupId: any) => (
            <button key={groupId} onClick={() => { onChangeGroup(groupId); }} className={`px-3 py-1 rounded-md text-[10px] font-bold whitespace-nowrap ${
              activeGroupId === groupId 
                ? 'bg-purple-600 text-white shadow-sm' 
                : (isDarkMode ? 'bg-slate-800 text-purple-300 hover:bg-slate-700' : 'bg-purple-100 text-purple-700 hover:bg-purple-200')
            }`}>
              Bill {groupId}
            </button>
          ))}
          <button onClick={() => { onAddGroup(); }} className={`px-2 py-1 rounded-md border border-dashed ${
            isDarkMode ? 'bg-slate-800 border-purple-700 text-purple-300 hover:bg-slate-700' : 'bg-white border-purple-300 text-purple-600 hover:bg-purple-50'
          }`}><Plus size={14} /></button>
        </div>
      </div>
      
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {items.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-gray-400 opacity-60">
            <Users size={48} className="mb-2" />
            <p className="text-xs">Empty Bill</p>
          </div>
        ) : items.map((item: any, idx: number) => (
          <div key={`${item.itemId}-${idx}`} className={`flex items-center justify-between p-3 rounded-xl border shadow-sm mb-2 ${
            isDarkMode ? 'bg-slate-800/90 border-slate-700/80 text-white' : 'bg-white border-gray-100 text-slate-800'
          }`}>
            <div className="flex-1 min-w-0 pr-2">
              <div className={`font-bold text-sm truncate ${isDarkMode ? 'text-slate-100' : 'text-gray-800'}`}>{item.name}</div>
              <div className={`text-[10px] ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>₹{item.price} x {item.quantity}</div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button type="button" onClick={() => { onUpdateQuantity(idx, Number(item.quantity) - 1); }} className={`w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-full ${
                isDarkMode ? 'bg-slate-700 text-white hover:bg-slate-600' : 'bg-gray-100 text-gray-800'
              }`}><Minus size={14} /></button>
              <span className="font-bold text-sm w-5 text-center">{item.quantity}</span>
              <button type="button" onClick={() => { onUpdateQuantity(idx, Number(item.quantity) + 1); }} className={`w-9 h-9 md:w-8 md:h-8 flex items-center justify-center rounded-full ${
                isDarkMode ? 'bg-slate-700 text-white hover:bg-slate-600' : 'bg-gray-100 text-gray-800'
              }`}><Plus size={14} /></button>
            </div>
          </div>
        ))}
      </div>

      <div className={`p-4 border-t ${isDarkMode ? 'bg-slate-950 border-slate-800' : 'bg-gray-50 border-gray-200'}`}>
        <div className="flex justify-between items-end mb-4">
          <span className={`font-medium text-xs ${isDarkMode ? 'text-slate-400' : 'text-gray-500'}`}>Total</span>
          <span className={`text-2xl font-black font-mono ${isDarkMode ? 'text-purple-400' : 'text-purple-900'}`}>₹{total}</span>
        </div>
        <div className="flex gap-2">
          {onBackToMenu && (
            <button
              type="button"
              onClick={onBackToMenu}
              className={`md:hidden px-3.5 py-4 rounded-xl font-black text-xs uppercase tracking-wider border transition-all ${
                isDarkMode ? 'bg-slate-800 border-slate-700 text-slate-200' : 'bg-white border-gray-300 text-slate-700'
              }`}
            >
              + Items
            </button>
          )}
          <button onClick={() => { onCheckout(); }} disabled={items.length === 0} className="flex-1 bg-purple-500 hover:bg-purple-600 disabled:bg-gray-300 disabled:text-gray-500 text-white py-4 rounded-xl font-bold text-base shadow-lg flex items-center justify-center gap-2 transition-all"><Printer size={18} /> Checkout</button>
        </div>
      </div>
    </div>
  );
};

// ---- MAIN APP LOGIC ----

// Execute one-time local cleanup of pre-saved finance data before React mounts
if (typeof window !== 'undefined') {
  try {
    if (localStorage.getItem(LOCAL_FINANCE_PURGE_KEY) !== 'done') {
      clearLocalFinanceStorage(true);
      localStorage.setItem(LOCAL_FINANCE_PURGE_KEY, 'done');
    }
  } catch (e) {}
}

export default function App() {

  const [selectedFloor, setSelectedFloor] = useState<FloorType>('Ground Floor');
  const [activeTableId, setActiveTableId] = useState<string>('');
  const [activeGroupId, setActiveGroupId] = useState<number>(1);
  const [showTableRequiredModal, setShowTableRequiredModal] = useState(false);
  const [mobilePane, setMobilePane] = useState<'TABLES' | 'MENU' | 'BILL'>('TABLES');

  const handleSelectFloor = (floor: FloorType) => {
    setSelectedFloor(floor);
    setActiveTableId(''); // Compulsory table selection: reset table when clicking any floor button
  };

  const [orders, setOrders] = useState<Record<string, OrderItem[]>>(() => {
    try {
      const saved = localStorage.getItem('rsb_orders');
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  });

  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    try {
      const saved = localStorage.getItem('rsb_menu');
      return saved ? JSON.parse(saved) : MENU_ITEMS;
    } catch { return MENU_ITEMS; }
  });
  const [dailyStats, setDailyStats] = useState<DailyStats>(() => {
    try {
      const saved = localStorage.getItem('rsb_stats');
      return saved ? JSON.parse(saved) : { totalRevenue: 0, totalBills: 0 };
    } catch { return { totalRevenue: 0, totalBills: 0 }; }
  });
  const [transactionHistory, setTransactionHistory] = useState<Transaction[]>(() => {
    try {
      const saved = localStorage.getItem('rsb_history');
      return saved ? JSON.parse(saved) : [];
    } catch { return []; }
  });
  const [monthlySales, setMonthlySales] = useState<Record<string, MonthlySaleRecord>>(() => {
    try {
      const saved = localStorage.getItem('rsb_monthlySales');
      return saved ? JSON.parse(saved) : {};
    } catch { return {}; }
  });
  const [billNo, setBillNo] = useState<number>(() => {
    try {
      const saved = localStorage.getItem('rsb_billNo');
      return saved ? (parseInt(saved) || 1) : 1;
    } catch { return 1; }
  });
  const [customLogo, setCustomLogo] = useState<string | null>(() => {
    try { return localStorage.getItem('rsb_logo') || null; } catch { return null; }
  });

  const [clearedBackup, setClearedBackup] = useState<{
    orders: Record<string, OrderItem[]>;
    dailyStats: DailyStats;
    transactionHistory: Transaction[];
    billNo: number;
    timestamp: string;
  } | null>(() => {
    try {
      const saved = localStorage.getItem('rsb_cleared_backup');
      return saved ? JSON.parse(saved) : null;
    } catch { return null; }
  });

  const handleUndoClear = () => {
    if (!clearedBackup) {
      alert("No cleared data backup snapshot available.");
      return;
    }

    const restoredOrders = clearedBackup.orders || {};
    const restoredStats = clearedBackup.dailyStats || { totalRevenue: 0, totalBills: 0 };
    const restoredHistory = clearedBackup.transactionHistory || [];
    const restoredBillNo = clearedBackup.billNo || billNo;

    setOrders(restoredOrders);
    setDailyStats(restoredStats);
    setTransactionHistory(restoredHistory);
    setBillNo(restoredBillNo);

    updateLiveState(restoredOrders, restoredStats, restoredBillNo);
    restoredHistory.forEach(tx => {
      addTransactionToCloud(tx);
    });

    alert("Successfully restored all floor sales, daily bill counts, and table food data!");
  };

  const [showAnalytics, setShowAnalytics] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [settingsInitialTab, setSettingsInitialTab] = useState<'MENU' | 'RESTORE' | 'PRINTER' | 'INSTALL'>('MENU');
  const [showCheckout, setShowCheckout] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const [splashMounted, setSplashMounted] = useState(true);
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('rsb_dark_mode') === 'true';
    } catch { return false; }
  });

  const toggleDarkMode = () => {
    setIsDarkMode(prev => {
      const next = !prev;
      try { localStorage.setItem('rsb_dark_mode', String(next)); } catch {}
      return next;
    });
  };

  const [orderPadConfig, setOrderPadConfig] = useState<{item: MenuItem, mode: NumberPadMode} | null>(null);
  const [printReceiptData, setPrintReceiptData] = useState<ReceiptPayload | null>(null);
  const [reprintTx, setReprintTx] = useState<Transaction | null>(null);
  const [isReprinting, setIsReprinting] = useState(false);
  const [reprintStatusMessage, setReprintStatusMessage] = useState<{ text: string; type: 'info' | 'success' | 'error' } | null>(null);

  // Thermal Printer (GVM G-8BT3 80mm) state
  const [printerMethod, setPrinterMethod] = useState<'bluetooth' | 'usb' | 'rawbt' | 'system'>(() => {
    try {
      return (localStorage.getItem('rsb_printer_method') as any) || 'bluetooth';
    } catch {
      return 'bluetooth';
    }
  });
  const [btPrinterName, setBtPrinterName] = useState<string | null>(() => getConnectedBluetoothPrinterName());
  const [isPrinting, setIsPrinting] = useState<boolean>(false);
  const [printStatusMessage, setPrintStatusMessage] = useState<{ text: string; type: 'success' | 'error' | 'info' } | null>(null);

  const handlePrinterMethodChange = (m: 'bluetooth' | 'usb' | 'rawbt' | 'system') => {
    setPrinterMethod(m);
    try {
      localStorage.setItem('rsb_printer_method', m);
    } catch {}
  };

  // 1. Realtime Cloud Subscriptions (purges pre-saved finance data once, then syncs live data)
  useEffect(() => {
    let isMounted = true;
    let unsubLive = () => {};
    let unsubTx = () => {};
    let unsubMonthly = () => {};
    let unsubMenu = () => {};

    const initSync = async () => {
      const purged = await ensurePreSavedFinancePurged();
      if (!isMounted) return;

      if (purged) {
        setDailyStats({ totalRevenue: 0, totalBills: 0 });
        setTransactionHistory([]);
        setMonthlySales({});
        setClearedBackup(null);
        setBillNo(1);
      }

      unsubLive = subscribeLiveState((data) => {
        if (data.orders) setOrders(data.orders);
        if (data.dailyStats) {
          setDailyStats({
            totalRevenue: Number(data.dailyStats.totalRevenue || 0),
            totalBills: Number(data.dailyStats.totalBills || 0)
          });
        }
        if (data.billNo) setBillNo(Number(data.billNo));
      });

      unsubTx = subscribeTransactions((txs) => {
        if (Array.isArray(txs)) {
          setTransactionHistory(txs);
        }
      });

      unsubMonthly = subscribeMonthlySales((monthlyMap) => {
        setMonthlySales(monthlyMap);
      });

      unsubMenu = subscribeMenuCatalog((items) => {
        if (items && items.length > 0) setMenuItems(items);
      });
    };

    initSync();

    return () => {
      isMounted = false;
      unsubLive();
      unsubTx();
      unsubMonthly();
      unsubMenu();
    };
  }, []);

  useEffect(() => {
    const splashTimer = setTimeout(() => {
        setShowSplash(false);
        const unmountTimer = setTimeout(() => setSplashMounted(false), 1200);
        return () => clearTimeout(unmountTimer);
    }, 2200); 
    return () => { clearTimeout(splashTimer); };
  }, []);

  // Backup persist to local storage (does NOT write to Firestore to prevent page-refresh resets)
  useEffect(() => { 
    try {
      localStorage.setItem('rsb_orders', JSON.stringify(orders)); 
      localStorage.setItem('rsb_stats', JSON.stringify(dailyStats));
      localStorage.setItem('rsb_billNo', billNo.toString());
      localStorage.setItem('rsb_history', JSON.stringify(transactionHistory));
      localStorage.setItem('rsb_monthlySales', JSON.stringify(monthlySales));
      localStorage.setItem('rsb_menu', JSON.stringify(menuItems));
      if (customLogo) localStorage.setItem('rsb_logo', customLogo);
      else localStorage.removeItem('rsb_logo');
    } catch (e) {}
  }, [orders, dailyStats, billNo, transactionHistory, monthlySales, menuItems, customLogo]);
  
  const currentOrderKey = `${activeTableId}__${activeGroupId}`;
  const activeOrderItems = orders[currentOrderKey] || [];
  const currentTotal = activeOrderItems.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  
  const getExistingGroups = (tableId: string) => {
    const groups = new Set<number>([1]);
    Object.keys(orders).forEach(key => { if (key.startsWith(`${tableId}__`)) { const p = key.split('__'); if (p[1]) groups.add(parseInt(p[1])); } });
    return Array.from(groups).sort((a, b) => a - b);
  };

  const handleSelectTable = (id: string) => { 
    setActiveTableId(id); 
    setActiveGroupId(1); 
    setMobilePane('MENU');
    
    // Automatically add a Special Order if any SPECIAL button (GF, 1F, or legacy) is clicked
    if (id === 'SPECIAL' || id === 'SPECIAL_GF' || id === 'SPECIAL_1F') {
      const specialItem = menuItems.find(i => i.id === 'special_kg');
      if (specialItem) {
        const variant = specialItem.variants[0];
        const key = `${id}__1`;
        const current = orders[key] || [];
        const existingIdx = current.findIndex(i => i.itemId === specialItem.id && i.variant === variant.variant && i.price === variant.price);
        let newItems;
        if (existingIdx >= 0) {
          newItems = [...current];
          newItems[existingIdx] = { ...newItems[existingIdx], quantity: newItems[existingIdx].quantity + 1 };
        } else {
          newItems = [...current, { 
            itemId: specialItem.id, 
            name: specialItem.name, 
            nameMarathi: specialItem.nameMarathi, 
            variant: variant.variant, 
            price: variant.price, 
            quantity: 1 
          }];
        }
        const newOrders = { ...orders, [key]: newItems };
        setOrders(newOrders);
        updateLiveState(newOrders, dailyStats, billNo);
      }
    }
  };

  const handleAddItem = (item: MenuItem, variant: ItemVariant, price: number, quantity: number = 1, overwriteQty: boolean = false) => {
    if (!activeTableId) {
      setShowTableRequiredModal(true);
      return;
    }
    const current = orders[currentOrderKey] || [];
    const existingIdx = current.findIndex(i => i.itemId === item.id && i.variant === variant && i.price === price);
    let newItems;
    if (existingIdx >= 0) { 
      newItems = [...current]; 
      newItems[existingIdx] = { 
        ...newItems[existingIdx], 
        quantity: overwriteQty ? quantity : Math.max(0, newItems[existingIdx].quantity + quantity) 
      }; 
      if (newItems[existingIdx].quantity === 0) newItems.splice(existingIdx, 1);
    }
    else if (quantity > 0) newItems = [...current, { itemId: item.id, name: item.name, nameMarathi: item.nameMarathi, variant, price, quantity }]; 
    else newItems = current;

    const newOrders = { ...orders };
    if (newItems.length === 0) {
      delete newOrders[currentOrderKey];
    } else {
      newOrders[currentOrderKey] = newItems;
    }

    setOrders(newOrders);
    updateLiveState(newOrders, dailyStats, billNo);
  };

  const handleUpdateQuantityByIndex = (index: number, newQty: number) => {
    const current = [...(orders[currentOrderKey] || [])];
    if (index < 0 || index >= current.length) return;
    if (newQty <= 0) current.splice(index, 1);
    else current[index] = { ...current[index], quantity: newQty };

    const newOrders = { ...orders };
    if (current.length === 0) {
      delete newOrders[currentOrderKey];
    } else {
      newOrders[currentOrderKey] = current;
    }
    Object.keys(newOrders).forEach(key => {
      if (!newOrders[key] || newOrders[key].length === 0) {
        delete newOrders[key];
      }
    });

    setOrders(newOrders);
    updateLiveState(newOrders, dailyStats, billNo);
  };

  const handlePrintAndClose = async (shouldPrint: boolean = true, methodOverride?: 'bluetooth' | 'usb' | 'rawbt' | 'system') => {
    const activeMethod = methodOverride || printerMethod;
    const currentFloor = getFloorForTable(activeTableId);
    
    // Save current receipt payload so print render has correct data even after order is cleared from live state
    const receiptToPrint: ReceiptPayload = {
      items: [...activeOrderItems],
      tableId: activeTableId,
      floor: currentFloor,
      groupId: activeGroupId,
      total: currentTotal,
      billNo: billNo,
      customLogo: customLogo
    };

    const completedTransaction: Transaction = { 
      id: Number(billNo), 
      date: new Date().toISOString(), 
      total: Number(currentTotal || 0), 
      floor: currentFloor,
      tableId: activeTableId,
      groupId: activeGroupId,
      items: activeOrderItems.map(i => ({ 
        name: i.name, 
        quantity: Number(i.quantity || 0),
        price: Number(i.price || 0),
        variant: i.variant
      })) 
    };

    const updatedHistory = [...transactionHistory, completedTransaction];
    const newHistoryRevenue = updatedHistory.reduce((sum, tx) => sum + Number(tx.total || 0), 0);
    const newHistoryBills = updatedHistory.length;

    const newStats: DailyStats = { 
      totalRevenue: newHistoryRevenue, 
      totalBills: newHistoryBills 
    };
    const newBillNo = Number(billNo) + 1;
    
    // Clear order for this table/group and remove any empty keys
    const newOrders = { ...orders };
    delete newOrders[currentOrderKey];
    Object.keys(newOrders).forEach(key => {
      if (!newOrders[key] || newOrders[key].length === 0) {
        delete newOrders[key];
      }
    });

    if (shouldPrint) {
      setPrintReceiptData(receiptToPrint);
      setIsPrinting(true);
      setPrintStatusMessage({ text: `Printing to GVM G-8BT3 via ${activeMethod.toUpperCase()}...`, type: 'info' });

      try {
        if (activeMethod === 'bluetooth') {
          const res = await printViaBluetooth(receiptToPrint);
          if (!res.success) {
            setIsPrinting(false);
            setPrintStatusMessage({ 
              text: res.message || 'Bluetooth connection failed. Make sure G-8BT3 is powered on, or switch to RawBT / System Print.', 
              type: 'error' 
            });
            return;
          }
          setBtPrinterName(getConnectedBluetoothPrinterName());
        } else if (activeMethod === 'usb') {
          const res = await printViaUsbSerial(receiptToPrint);
          if (!res.success) {
            setIsPrinting(false);
            setPrintStatusMessage({ text: res.message || 'USB print failed.', type: 'error' });
            return;
          }
        } else if (activeMethod === 'rawbt') {
          await printViaRawBt(receiptToPrint);
        } else {
          // System / Browser print — allow React to commit receipt payload before opening dialog
          await new Promise((r) => setTimeout(r, 80));
          printViaSystemDialog();
        }
      } catch (err: any) {
        setIsPrinting(false);
        setPrintStatusMessage({ text: err?.message || 'Print error. Try RawBT or System Print.', type: 'error' });
        return;
      }
      setIsPrinting(false);
    }

    // 1. Update state and sync to cloud across all devices
    setDailyStats(newStats);
    setTransactionHistory(prev => [...prev, completedTransaction]);
    setBillNo(newBillNo);
    setOrders(newOrders);
    setActiveGroupId(1);
    setShowCheckout(false);
    setPrintStatusMessage(null);

    // Sync cleared table order to cloud immediately across all devices
    addTransactionToCloud(completedTransaction);
    updateLiveState(newOrders, newStats, newBillNo);

    // Auto-update monthly sales archive
    const now = new Date();
    const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const monthName = now.toLocaleString('en-US', { month: 'long', year: 'numeric' });

    setMonthlySales(prev => {
      const existing = prev[monthKey] || {
        monthKey,
        monthName,
        totalRevenue: 0,
        totalBills: 0,
        floorBreakdown: { 'Ground Floor': 0, '1st Floor': 0, '2nd Floor': 0, 'Takeout / Parcel': 0, 'Special': 0, 'Zomato / Swiggy': 0 }
      };

      const newFloorBreakdown: MonthlyFloorBreakdown = { ...existing.floorBreakdown };
      const floorName = currentFloor as keyof MonthlyFloorBreakdown;
      newFloorBreakdown[floorName] = (newFloorBreakdown[floorName] || 0) + currentTotal;

      const updatedRecord: MonthlySaleRecord = {
        ...existing,
        totalRevenue: existing.totalRevenue + currentTotal,
        totalBills: existing.totalBills + 1,
        floorBreakdown: newFloorBreakdown,
        lastUpdated: now.toISOString()
      };

      saveMonthlySaleToCloud(updatedRecord);

      return {
        ...prev,
        [monthKey]: updatedRecord
      };
    });
  };

  // Build an exact ReceiptPayload from a historical Transaction without modifying any sales/finance data
  const buildReceiptPayloadFromTransaction = (tx: Transaction): ReceiptPayload => {
    const parsedDate = tx.date ? new Date(tx.date) : new Date();
    const validDate = !Number.isNaN(parsedDate.getTime()) ? parsedDate : new Date();
    const dateStr = `${String(validDate.getDate()).padStart(2, '0')}/${String(validDate.getMonth() + 1).padStart(2, '0')}/${validDate.getFullYear()}`;
    const timeStr = `${String(validDate.getHours()).padStart(2, '0')}:${String(validDate.getMinutes()).padStart(2, '0')}`;

    const rawItems = Array.isArray(tx.items) ? tx.items : [];
    const txTotal = Number(tx.total || 0);

    // Resolve item unit prices: use stored price when present, otherwise match menuItems or infer from bill total
    const resolvedItems: OrderItem[] = rawItems.map((item, idx) => {
      const qty = Math.max(1, Number(item.quantity || 1));
      if (typeof item.price === 'number' && !Number.isNaN(item.price)) {
        return {
          itemId: `hist_${tx.id}_${idx}`,
          name: item.name,
          variant: item.variant || 'Add',
          price: item.price,
          quantity: qty
        };
      }

      if (rawItems.length === 1) {
        return {
          itemId: `hist_${tx.id}_${idx}`,
          name: item.name,
          variant: item.variant || 'Add',
          price: Math.round((txTotal / qty) * 100) / 100,
          quantity: qty
        };
      }

      const matchedMenu = menuItems.find(
        (m) => m.name.trim().toLowerCase() === String(item.name || '').trim().toLowerCase()
      );
      const matchedVariant = item.variant
        ? matchedMenu?.variants.find((v) => v.variant === item.variant)
        : matchedMenu?.variants[0];

      return {
        itemId: matchedMenu?.id || `hist_${tx.id}_${idx}`,
        name: item.name,
        variant: item.variant || matchedVariant?.variant || 'Add',
        price: matchedVariant ? Number(matchedVariant.price) : -1,
        quantity: qty
      };
    });

    // If exactly one legacy item has an unknown price (-1), infer it from the remaining total
    const unknownIndices = resolvedItems
      .map((it, idx) => (it.price < 0 ? idx : -1))
      .filter((idx) => idx >= 0);

    if (unknownIndices.length === 1) {
      const uIdx = unknownIndices[0];
      const knownSum = resolvedItems.reduce(
        (sum, it, idx) => (idx === uIdx ? sum : sum + it.price * it.quantity),
        0
      );
      const remaining = Math.max(0, txTotal - knownSum);
      resolvedItems[uIdx] = {
        ...resolvedItems[uIdx],
        price: Math.round((remaining / Math.max(1, resolvedItems[uIdx].quantity)) * 100) / 100
      };
    } else if (unknownIndices.length > 1) {
      unknownIndices.forEach((idx) => {
        resolvedItems[idx] = { ...resolvedItems[idx], price: 0 };
      });
    }

    const resolvedFloor =
      tx.tableId === 'PARCEL_GF' || tx.tableId === 'SPECIAL_GF'
        ? 'Ground Floor'
        : tx.tableId === 'PARCEL_1F' || tx.tableId === 'SPECIAL_1F'
        ? '1st Floor'
        : tx.floor || getFloorForTable(tx.tableId);

    return {
      items: resolvedItems,
      tableId: tx.tableId,
      floor: resolvedFloor,
      groupId: tx.groupId || 1,
      total: txTotal,
      billNo: Number(tx.id),
      dateStr,
      timeStr,
      customLogo
    };
  };

  // Re-print an existing bill from Bills History ONLY — never adds to finance, floor sales, history, or monthly totals
  const handleReprintBill = async (tx: Transaction, methodOverride?: 'bluetooth' | 'usb' | 'rawbt' | 'system') => {
    const activeMethod = methodOverride || printerMethod;
    const receiptToPrint = buildReceiptPayloadFromTransaction(tx);

    setPrintReceiptData(receiptToPrint);
    setIsReprinting(true);
    setReprintStatusMessage({ text: `Re-printing Bill #${tx.id} via ${activeMethod.toUpperCase()}...`, type: 'info' });

    try {
      if (activeMethod === 'bluetooth') {
        const res = await printViaBluetooth(receiptToPrint);
        if (!res.success) {
          setIsReprinting(false);
          setReprintStatusMessage({
            text: res.message || 'Bluetooth connection failed. Make sure G-8BT3 is powered on, or switch to USB.',
            type: 'error'
          });
          return;
        }
        setBtPrinterName(getConnectedBluetoothPrinterName());
      } else if (activeMethod === 'usb') {
        const res = await printViaUsbSerial(receiptToPrint);
        if (!res.success) {
          setIsReprinting(false);
          setReprintStatusMessage({ text: res.message || 'USB print failed.', type: 'error' });
          return;
        }
      } else if (activeMethod === 'rawbt') {
        await printViaRawBt(receiptToPrint);
      } else {
        await new Promise((r) => setTimeout(r, 80));
        printViaSystemDialog();
      }
      setReprintStatusMessage({ text: `Bill #${tx.id} re-printed! (Sales & Finance unchanged)`, type: 'success' });
    } catch (err: any) {
      setReprintStatusMessage({ text: err?.message || 'Re-print error. Please check printer connection.', type: 'error' });
    } finally {
      setIsReprinting(false);
    }
  };

  const handleOpenCustomRoti = (currentQty: number) => {
    if (!activeTableId) {
      setShowTableRequiredModal(true);
      return;
    }
    const rotiItem = menuItems.find(i => i.id === 'roti');
    if (rotiItem) setOrderPadConfig({ item: rotiItem, mode: 'QTY_SET' });
  };

  const handleOpenExtraAddon = () => {
    if (!activeTableId) {
      setShowTableRequiredModal(true);
      return;
    }
    const addonItem = menuItems.find(i => i.id === 'extra_addon');
    if (addonItem) setOrderPadConfig({ item: addonItem, mode: 'PRICE_MOD' });
  };

  const activeTableOrdersTotal = useMemo(() => {
    return Object.values(orders).reduce((total, itemList) => {
      if (!Array.isArray(itemList)) return total;
      return total + itemList.reduce((sum, item) => sum + (Number(item.price || 0) * Number(item.quantity || 0)), 0);
    }, 0);
  }, [orders]);

  const historyTotalRevenue = useMemo(() => {
    return transactionHistory.reduce((sum, tx) => sum + Number(tx.total || 0), 0);
  }, [transactionHistory]);

  const historyTotalBills = useMemo(() => {
    return transactionHistory.length;
  }, [transactionHistory]);

  const effectiveDailyStats = useMemo(() => {
    const totalBilledRevenue = historyTotalRevenue;
    const totalBillsCount = historyTotalBills;

    return {
      totalRevenue: totalBilledRevenue,
      totalBills: totalBillsCount,
      activeOrdersTotal: activeTableOrdersTotal,
      grandTotalWithActive: totalBilledRevenue + activeTableOrdersTotal
    };
  }, [historyTotalRevenue, historyTotalBills, activeTableOrdersTotal]);

  return (
    <>
      <div className="h-full flex flex-col no-print bg-gray-100 text-gray-800 relative overflow-hidden" style={{ height: '100dvh' }}>
        {orderPadConfig && (
           <NumberPad initialValue={0} itemName={orderPadConfig.item.name} mode={orderPadConfig.mode} onAction={(val, action) => {
               if (orderPadConfig.mode === 'QTY_SET') {
                 if (action === 'ADD') handleAddItem(orderPadConfig.item, 'Add', orderPadConfig.item.variants[0].price, val, false);
                 else if (action === 'SUBTRACT') handleAddItem(orderPadConfig.item, 'Add', orderPadConfig.item.variants[0].price, -val, false);
                 else handleAddItem(orderPadConfig.item, 'Add', orderPadConfig.item.variants[0].price, val, true);
               } else {
                 if (action === 'ADD' || action === 'SET') handleAddItem(orderPadConfig.item, 'Add', val, 1, false);
                 else if (action === 'SUBTRACT') {
                    const existingIdx = activeOrderItems.findIndex(i => i.itemId === orderPadConfig.item.id && i.price === val);
                    if (existingIdx !== -1) handleUpdateQuantityByIndex(existingIdx, activeOrderItems[existingIdx].quantity - 1);
                 }
               }
               setOrderPadConfig(null);
             }} onCancel={() => setOrderPadConfig(null)} />
        )}
        
        {splashMounted && (
          <div className={`fixed inset-0 z-[300] flex flex-col items-center justify-center transition-all duration-1000 splash-gradient select-none ${showSplash ? 'opacity-100 scale-100' : 'opacity-0 scale-105 pointer-events-none blur-xl'}`}>
            
            {/* Ambient Floating Culinary Delicacies & Ember Orbs */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
              {/* Ember Orbs */}
              <div className="absolute top-1/3 left-1/4 w-3 h-3 rounded-full bg-amber-500/40 blur-sm animate-ember-1"></div>
              <div className="absolute top-1/2 right-1/4 w-4 h-4 rounded-full bg-orange-500/50 blur-sm animate-ember-2"></div>
              <div className="absolute bottom-1/3 left-1/2 w-2 h-2 rounded-full bg-yellow-400/40 blur-xs animate-ember-1" style={{ animationDelay: '1s' }}></div>

              {/* Floating Non-Veg Culinary Icons */}
              {/* 1. Chicken Drumstick Top-Left */}
              <div className="absolute top-[12%] left-[8%] animate-float-food-1 text-amber-400/25 flex items-center justify-center p-3 rounded-full bg-amber-500/5 border border-amber-500/10 backdrop-blur-[2px]">
                <Drumstick className="w-9 h-9 sm:w-12 sm:h-12 text-amber-400/30" />
              </div>

              {/* 2. Fish Top-Right */}
              <div className="absolute top-[18%] right-[10%] animate-float-food-2 text-orange-400/25 flex items-center justify-center p-3.5 rounded-full bg-orange-500/5 border border-orange-500/10 backdrop-blur-[2px]" style={{ animationDelay: '0.8s' }}>
                <Fish className="w-10 h-10 sm:w-14 sm:h-14 text-orange-400/30" />
              </div>

              {/* 3. Prawns Middle-Left */}
              <div className="absolute top-[52%] left-[6%] animate-float-food-rotate text-amber-300/25 flex items-center justify-center p-3 rounded-full bg-amber-400/5 border border-amber-400/10 backdrop-blur-[2px]" style={{ animationDelay: '1.5s' }}>
                <PrawnIcon size={38} className="text-amber-300/30" />
              </div>

              {/* 4. Eggs Middle-Right */}
              <div className="absolute top-[48%] right-[6%] animate-float-food-1 text-yellow-300/25 flex items-center justify-center p-3 rounded-full bg-yellow-500/5 border border-yellow-500/10 backdrop-blur-[2px]" style={{ animationDelay: '2s' }}>
                <Egg className="w-9 h-9 sm:w-11 sm:h-11 text-yellow-300/30" />
              </div>

              {/* 5. Chicken Drumstick Bottom-Right */}
              <div className="absolute bottom-[12%] right-[14%] animate-float-food-2 text-amber-400/20 flex items-center justify-center p-2.5 rounded-full bg-amber-500/5 border border-amber-500/10 backdrop-blur-[2px]" style={{ animationDelay: '2.8s' }}>
                <Drumstick className="w-8 h-8 sm:w-10 sm:h-10 text-amber-400/25" />
              </div>

              {/* 6. Fish Bottom-Left */}
              <div className="absolute bottom-[15%] left-[12%] animate-float-food-1 text-orange-400/20 flex items-center justify-center p-2.5 rounded-full bg-orange-500/5 border border-orange-500/10 backdrop-blur-[2px]" style={{ animationDelay: '3.2s' }}>
                <Fish className="w-8 h-8 sm:w-11 sm:h-11 text-orange-400/25" />
              </div>

              {/* 7. Prawns Upper-Center-Right */}
              <div className="absolute top-[26%] right-[26%] animate-float-food-rotate text-amber-200/15 flex items-center justify-center p-2 rounded-full bg-amber-500/5 border border-amber-500/5" style={{ animationDelay: '0.4s' }}>
                <PrawnIcon size={28} className="text-amber-300/20" />
              </div>

              {/* 8. Egg Lower-Center-Left */}
              <div className="absolute bottom-[28%] left-[26%] animate-float-food-2 text-yellow-200/15 flex items-center justify-center p-2 rounded-full bg-yellow-500/5 border border-yellow-500/5" style={{ animationDelay: '1.8s' }}>
                <Egg className="w-7 h-7 text-yellow-200/20" />
              </div>
            </div>

            <div className="relative flex flex-col items-center text-center px-6 max-w-lg w-full">
                
                {/* Glowing Brand Emblem */}
                <div className="relative mb-6 flex items-center justify-center">
                   <div className="absolute w-24 h-24 rounded-full bg-amber-500/20 animate-pulse-ring-1"></div>
                   <div className="absolute w-24 h-24 rounded-full bg-orange-500/20 animate-pulse-ring-2"></div>
                   <div className="relative w-20 h-20 rounded-2xl bg-gradient-to-br from-amber-500 via-orange-600 to-amber-700 flex items-center justify-center shadow-2xl shadow-amber-500/40 border border-amber-300/30 transform hover:rotate-6 transition-transform">
                      {customLogo ? (
                        <img src={customLogo} alt="Logo" className="w-14 h-14 object-contain rounded-xl drop-shadow-md" />
                      ) : (
                        <Flame className="w-10 h-10 text-amber-100 drop-shadow-lg animate-pulse" />
                      )}
                   </div>
                </div>

                {/* Main Title Cinematic Reveal */}
                <div className="animate-cinematic-pop">
                   <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs font-semibold tracking-wider uppercase mb-3">
                      <Sparkles size={12} className="text-amber-400 animate-spin" style={{ animationDuration: '4s' }} />
                      Authentic Saoji Taste
                   </div>

                   <h1 className="text-4xl sm:text-6xl font-black tracking-tight leading-none uppercase drop-shadow-2xl">
                     <span className="text-shimmer-gold font-playfair">RAVI SAOJI</span>
                   </h1>
                   
                   <p className="mt-1 text-lg sm:text-xl font-bold tracking-widest text-slate-300 font-sans uppercase opacity-90">
                     Family Restaurant
                   </p>

                   <div className="flex items-center justify-center gap-3 mt-4">
                      <div className="h-px bg-gradient-to-r from-transparent via-amber-500/60 to-transparent w-16"></div>
                      <span className="text-[11px] font-mono tracking-[0.3em] text-amber-400/80 uppercase font-semibold">Smart POS Engine</span>
                      <div className="h-px bg-gradient-to-r from-transparent via-amber-500/60 to-transparent w-16"></div>
                   </div>
                </div>

                {/* Smooth Bottom Loading Progress Bar */}
                <div className="mt-10 w-48 sm:w-64 flex flex-col items-center gap-2">
                   <div className="w-full h-1.5 bg-slate-800/80 rounded-full overflow-hidden border border-slate-700/50 p-0.5 shadow-inner">
                      <div className="h-full bg-gradient-to-r from-amber-500 via-orange-400 to-amber-300 rounded-full animate-progress-fill shadow-sm shadow-amber-500/50"></div>
                   </div>
                   <span className="text-[10px] font-mono tracking-widest text-slate-400 uppercase font-medium animate-pulse">
                      Initializing Cloud POS...
                   </span>
                </div>

            </div>
          </div>
        )}

        <div className="flex flex-col md:flex-row overflow-hidden flex-1 min-h-0">
          <div className={`${mobilePane === 'TABLES' ? 'flex' : 'hidden'} md:flex flex-1 md:flex-none min-h-0 overflow-hidden`}>
            <Sidebar 
              selectedFloor={selectedFloor}
              onSelectFloor={handleSelectFloor}
              activeTableId={activeTableId} 
              onSelectTable={handleSelectTable} 
              orders={orders} 
              stats={effectiveDailyStats} 
              billNo={billNo} 
              onClearStatsRequest={() => setShowClearConfirm(true)} 
              onOpenAnalytics={() => setShowAnalytics(true)} 
              onOpenSettings={() => {
                setSettingsInitialTab('MENU');
                setShowSettings(true);
              }} 
            />
          </div>
          <div className={`${mobilePane === 'MENU' ? 'flex' : 'hidden'} md:flex flex-1 min-w-0 min-h-0 h-full overflow-hidden`}>
            <Menu 
              items={menuItems} 
              onAddItem={handleAddItem} 
              activeOrderItems={activeOrderItems} 
              onOpenCustomRoti={handleOpenCustomRoti} 
              onOpenExtraAddon={handleOpenExtraAddon} 
              isDarkMode={isDarkMode}
              toggleDarkMode={toggleDarkMode}
              selectedFloor={selectedFloor}
              activeTableId={activeTableId}
              onBackToTables={() => setMobilePane('TABLES')}
            />
          </div>
          <div className={`${mobilePane === 'BILL' ? 'flex' : 'hidden'} md:flex flex-1 md:flex-none min-h-0 overflow-hidden`}>
            <BillPanel 
              tableId={activeTableId} 
              activeGroupId={activeGroupId} 
              onChangeGroup={setActiveGroupId} 
              onAddGroup={() => setActiveGroupId(Math.max(...getExistingGroups(activeTableId)) + 1)} 
              existingGroups={getExistingGroups(activeTableId)} 
              items={activeOrderItems} 
              onUpdateQuantity={handleUpdateQuantityByIndex} 
              onCheckout={() => setShowCheckout(true)} 
              total={currentTotal} 
              isDarkMode={isDarkMode}
              onBackToMenu={() => setMobilePane('MENU')}
              onBackToTables={() => setMobilePane('TABLES')}
            />
          </div>
        </div>

        {/* Sticky Mobile Pane Switcher (Hidden on md+ tablets/desktops) */}
        <nav className="md:hidden shrink-0 h-14 bg-slate-950 border-t border-slate-800 grid grid-cols-3 z-40 select-none">
          <button
            type="button"
            onClick={() => setMobilePane('TABLES')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-black uppercase tracking-wider transition-colors ${
              mobilePane === 'TABLES' ? 'text-orange-400 bg-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers size={18} />
            <span className="truncate max-w-[95%]">
              {activeTableId
                ? activeTableId === 'ONLINE'
                  ? 'Zomato'
                  : activeTableId.startsWith('PARCEL')
                  ? 'Parcel'
                  : activeTableId.startsWith('SPECIAL')
                  ? 'Special'
                  : `Tbl ${activeTableId}`
                : 'Tables'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('MENU')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-black uppercase tracking-wider border-x border-slate-800/80 transition-colors ${
              mobilePane === 'MENU' ? 'text-orange-400 bg-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <UtensilsCrossed size={18} />
            <span>Menu</span>
          </button>
          <button
            type="button"
            onClick={() => setMobilePane('BILL')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-black uppercase tracking-wider transition-colors relative ${
              mobilePane === 'BILL' ? 'text-purple-400 bg-slate-900' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <div className="relative flex items-center gap-1">
              <ShoppingBag size={18} />
              {activeOrderItems.length > 0 && (
                <span className="px-1.5 py-0.2 rounded-full bg-purple-600 text-white text-[9px] font-mono font-black leading-tight">
                  ₹{currentTotal}
                </span>
              )}
            </div>
            <span>
              Bill {activeOrderItems.length > 0 ? `(${activeOrderItems.reduce((s, i) => s + Number(i.quantity || 0), 0)})` : ''}
            </span>
          </button>
        </nav>

        {showTableRequiredModal && (
          <TableRequiredModal 
            selectedFloor={selectedFloor} 
            onClose={() => setShowTableRequiredModal(false)} 
          />
        )}
        {showAnalytics && (
          <BusinessHubModal 
            history={transactionHistory} 
            monthlySales={monthlySales} 
            dailyStats={effectiveDailyStats} 
            orders={orders} 
            onClose={() => setShowAnalytics(false)} 
            onReset={() => setShowClearConfirm(true)} 
            onReprintBill={(tx) => {
              setReprintStatusMessage(null);
              setReprintTx(tx);
            }}
            onWipeAllFinance={async () => {
              setDailyStats({ totalRevenue: 0, totalBills: 0 });
              setTransactionHistory([]);
              setMonthlySales({});
              setOrders({});
              setClearedBackup(null);
              setBillNo(1);
              await wipeAllFinanceDataCloud();
            }}
          />
        )}
        {reprintTx && (() => {
          const reprintPayload = buildReceiptPayloadFromTransaction(reprintTx);
          return (
            <div className="fixed inset-0 z-[240] flex items-center justify-center bg-black/65 backdrop-blur-sm p-2 sm:p-3">
              <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-md flex flex-col max-h-[95dvh] overflow-hidden">
                <div className="bg-slate-900 px-4 py-3 text-white flex justify-between items-center shrink-0">
                  <div className="flex items-center gap-2 min-w-0">
                    <Printer size={16} className="text-amber-400 shrink-0" />
                    <h3 className="font-black text-xs uppercase tracking-wider truncate">
                      Re-Print Bill #{reprintPayload.billNo}
                    </h3>
                    <span className="text-[9px] font-black uppercase text-emerald-300 bg-emerald-950/80 border border-emerald-500/40 px-2 py-0.5 rounded-md whitespace-nowrap shrink-0">
                      No Sales Added
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => { setReprintTx(null); setReprintStatusMessage(null); }}
                    className="p-1 hover:bg-white/10 rounded-lg transition-colors text-slate-400 hover:text-white shrink-0"
                  >
                    <X size={18} />
                  </button>
                </div>

                {/* Thermal Printer Output Switcher */}
                <div className="bg-slate-800 p-3 text-white border-b border-slate-700/80 space-y-2 shrink-0">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5 font-bold text-slate-300">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                      <span>Printer: <strong className="text-white">GVM G-8BT3</strong> (80mm)</span>
                    </div>
                    {btPrinterName && printerMethod === 'bluetooth' ? (
                      <span className="text-[9px] font-black uppercase text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 px-2 py-0.5 rounded-full flex items-center gap-1">
                        <Check size={10} /> {btPrinterName}
                      </span>
                    ) : (
                      <span className="text-[9px] font-bold text-slate-400">ESC/POS 576 dots</span>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 bg-slate-900/90 p-1.5 rounded-xl border border-slate-700/60">
                    <button
                      type="button"
                      onClick={() => handlePrinterMethodChange('bluetooth')}
                      className={`py-2 px-2 rounded-lg text-xs font-black uppercase tracking-tight flex items-center justify-center gap-1.5 transition-all ${
                        printerMethod === 'bluetooth'
                          ? 'bg-blue-600 text-white shadow-md'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Bluetooth size={14} /> BT Wireless (G-8BT3)
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrinterMethodChange('usb')}
                      className={`py-2 px-2 rounded-lg text-xs font-black uppercase tracking-tight flex items-center justify-center gap-1.5 transition-all ${
                        printerMethod === 'usb'
                          ? 'bg-emerald-600 text-white shadow-md'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Usb size={14} /> USB Cable
                    </button>
                  </div>

                  {printerMethod === 'bluetooth' && !btPrinterName && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await connectBluetoothPrinter();
                        if (res.success) {
                          setBtPrinterName(getConnectedBluetoothPrinterName());
                          setReprintStatusMessage({ text: 'Connected to G-8BT3 printer!', type: 'success' });
                        } else {
                          setReprintStatusMessage({ text: res.message || 'Bluetooth connection failed', type: 'error' });
                        }
                      }}
                      className="w-full py-1.5 px-2 bg-blue-600/30 hover:bg-blue-600/50 border border-blue-400/40 text-blue-200 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
                    >
                      <Bluetooth size={12} /> Tap to Pair G-8BT3 Bluetooth Now
                    </button>
                  )}
                </div>

                {/* Status Alert */}
                {reprintStatusMessage && (
                  <div className={`px-4 py-2.5 text-xs font-bold flex items-center justify-between shrink-0 ${
                    reprintStatusMessage.type === 'error'
                      ? 'bg-red-50 text-red-700 border-b border-red-200'
                      : reprintStatusMessage.type === 'success'
                      ? 'bg-emerald-50 text-emerald-700 border-b border-emerald-200'
                      : 'bg-blue-50 text-blue-700 border-b border-blue-200'
                  }`}>
                    <div className="flex items-center gap-2 flex-1">
                      {reprintStatusMessage.type === 'error' ? (
                        <AlertCircle size={16} className="shrink-0 text-red-600" />
                      ) : (
                        <Check size={16} className="shrink-0 text-emerald-600" />
                      )}
                      <span className="leading-tight">{reprintStatusMessage.text}</span>
                    </div>
                    <button type="button" onClick={() => setReprintStatusMessage(null)} className="ml-2 text-slate-400 hover:text-slate-600 p-0.5">
                      <X size={14} />
                    </button>
                  </div>
                )}

                {/* Receipt Visual Paper Preview */}
                <div className="p-2.5 sm:p-4 bg-slate-200 flex-1 overflow-y-auto overflow-x-auto flex items-start justify-center">
                  <div className="receipt-paper shadow-lg bg-white transform scale-90 sm:scale-95 origin-top">
                    <Receipt
                      items={reprintPayload.items}
                      tableId={reprintPayload.tableId}
                      floor={reprintPayload.floor}
                      groupId={reprintPayload.groupId}
                      total={reprintPayload.total}
                      billNo={reprintPayload.billNo}
                      dateStr={reprintPayload.dateStr}
                      timeStr={reprintPayload.timeStr}
                      preview={true}
                      customLogo={customLogo}
                    />
                  </div>
                </div>

                {/* Bottom Actions */}
                <div className="p-2.5 sm:p-3.5 bg-white border-t shrink-0 flex gap-2 sm:gap-2.5">
                  <button
                    type="button"
                    onClick={() => { setReprintTx(null); setReprintStatusMessage(null); }}
                    disabled={isReprinting}
                    className="flex-1 py-3 sm:py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-2xl font-black text-[10px] uppercase tracking-wider transition-all disabled:opacity-50 active:scale-95"
                  >
                    CLOSE
                  </button>
                  <button
                    type="button"
                    onClick={() => handleReprintBill(reprintTx)}
                    disabled={isReprinting}
                    className="flex-[2] py-3 sm:py-3.5 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white rounded-2xl font-black text-xs sm:text-sm shadow-xl flex items-center justify-center gap-1.5 sm:gap-2 transition-all disabled:opacity-50"
                  >
                    <Printer size={18} className="shrink-0" />
                    <span className="truncate">
                      {isReprinting
                        ? 'RE-PRINTING...'
                        : `RE-PRINT BILL (${
                            printerMethod === 'bluetooth'
                              ? 'BLUETOOTH'
                              : printerMethod === 'usb'
                              ? 'USB'
                              : printerMethod === 'rawbt'
                              ? 'RAWBT'
                              : 'SYSTEM'
                          })`}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          );
        })()}
        {showSettings && (
          <SettingsModal 
            items={menuItems} 
            customLogo={customLogo} 
            onLogoChange={setCustomLogo} 
            initialTab={settingsInitialTab} 
            onSave={(updatedItems) => {
              setMenuItems(updatedItems);
              saveMenuCatalogToCloud(updatedItems);
            }} 
            clearedBackup={clearedBackup}
            onUndoClear={handleUndoClear}
            printerMethod={printerMethod}
            onPrinterMethodChange={handlePrinterMethodChange}
            btPrinterName={btPrinterName}
            onConnectBluetooth={async () => {
              const res = await connectBluetoothPrinter();
              if (res.success) {
                setBtPrinterName(getConnectedBluetoothPrinterName());
                alert("Connected to GVM G-8BT3 Printer!");
              } else {
                alert(res.message || "Bluetooth connection failed");
              }
            }}
            onDisconnectBluetooth={() => {
              disconnectBluetoothPrinter();
              setBtPrinterName(null);
            }}
            onTestPrint={async (m) => {
              const res = await sendTestSlip(m, customLogo);
              if (!res.success) {
                alert(res.message || "Test print failed");
              }
            }}
            onClose={() => setShowSettings(false)} 
          />
        )}
        {showCheckout && (
          <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-3">
            <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-md flex flex-col max-h-[95dvh] overflow-hidden">
              <div className="bg-slate-900 px-4 py-3 text-white flex justify-between items-center shrink-0">
                <div className="flex items-center gap-2">
                  <Printer size={16} className="text-amber-400" />
                  <h3 className="font-black text-xs uppercase tracking-wider">3-Inch (80mm) Receipt</h3>
                </div>
                <button 
                  onClick={() => { setShowCheckout(false); setPrintStatusMessage(null); }} 
                  className="p-1 hover:bg-white/10 rounded-lg transition-colors text-slate-400 hover:text-white"
                >
                  <X size={18}/>
                </button>
              </div>

              {/* Thermal Printer Output Switcher */}
              <div className="bg-slate-800 p-3 text-white border-b border-slate-700/80 space-y-2 shrink-0">
                <div className="flex items-center justify-between text-[11px]">
                  <div className="flex items-center gap-1.5 font-bold text-slate-300">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                    <span>Printer: <strong className="text-white">GVM G-8BT3</strong> (80mm)</span>
                  </div>
                  {btPrinterName && printerMethod === 'bluetooth' ? (
                    <span className="text-[9px] font-black uppercase text-emerald-300 bg-emerald-950/70 border border-emerald-500/40 px-2 py-0.5 rounded-full flex items-center gap-1">
                      <Check size={10} /> {btPrinterName}
                    </span>
                  ) : (
                    <span className="text-[9px] font-bold text-slate-400">ESC/POS 576 dots</span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 bg-slate-900/90 p-1.5 rounded-xl border border-slate-700/60">
                  <button
                    type="button"
                    onClick={() => handlePrinterMethodChange('bluetooth')}
                    className={`py-2 px-2 rounded-lg text-xs font-black uppercase tracking-tight flex items-center justify-center gap-1.5 transition-all ${
                      printerMethod === 'bluetooth' 
                        ? 'bg-blue-600 text-white shadow-md' 
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Bluetooth size={14} /> BT Wireless (G-8BT3)
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePrinterMethodChange('usb')}
                    className={`py-2 px-2 rounded-lg text-xs font-black uppercase tracking-tight flex items-center justify-center gap-1.5 transition-all ${
                      printerMethod === 'usb' 
                        ? 'bg-emerald-600 text-white shadow-md' 
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Usb size={14} /> USB Cable
                  </button>
                </div>

                {printerMethod === 'bluetooth' && !btPrinterName && (
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await connectBluetoothPrinter();
                      if (res.success) {
                        setBtPrinterName(getConnectedBluetoothPrinterName());
                        setPrintStatusMessage({ text: 'Connected to G-8BT3 printer!', type: 'success' });
                      } else {
                        setPrintStatusMessage({ text: res.message || 'Bluetooth connection failed', type: 'error' });
                      }
                    }}
                    className="w-full py-1.5 px-2 bg-blue-600/30 hover:bg-blue-600/50 border border-blue-400/40 text-blue-200 rounded-lg text-[10px] font-black uppercase tracking-wider flex items-center justify-center gap-1 transition-all"
                  >
                    <Bluetooth size={12} /> Tap to Pair G-8BT3 Bluetooth Now
                  </button>
                )}
              </div>

              {/* Status Alert */}
              {printStatusMessage && (
                <div className={`px-4 py-2.5 text-xs font-bold flex items-center justify-between shrink-0 ${
                  printStatusMessage.type === 'error' 
                    ? 'bg-red-50 text-red-700 border-b border-red-200' 
                    : printStatusMessage.type === 'success' 
                    ? 'bg-emerald-50 text-emerald-700 border-b border-emerald-200' 
                    : 'bg-blue-50 text-blue-700 border-b border-blue-200'
                }`}>
                  <div className="flex items-center gap-2 flex-1">
                    {printStatusMessage.type === 'error' ? (
                      <AlertCircle size={16} className="shrink-0 text-red-600" />
                    ) : (
                      <Check size={16} className="shrink-0 text-emerald-600" />
                    )}
                    <span className="leading-tight">{printStatusMessage.text}</span>
                  </div>
                  <button onClick={() => setPrintStatusMessage(null)} className="ml-2 text-slate-400 hover:text-slate-600 p-0.5">
                    <X size={14} />
                  </button>
                </div>
              )}

              {/* Receipt Visual Paper Preview */}
              <div className="p-2.5 sm:p-4 bg-slate-200 flex-1 overflow-y-auto overflow-x-auto flex items-start justify-center">
                <div className="receipt-paper shadow-lg bg-white transform scale-90 sm:scale-95 origin-top">
                  <Receipt 
                    items={activeOrderItems} 
                    tableId={activeTableId} 
                    floor={getFloorForTable(activeTableId)}
                    groupId={activeGroupId} 
                    total={currentTotal} 
                    billNo={billNo} 
                    preview={true} 
                    customLogo={customLogo} 
                  />
                </div>
              </div>

              {/* Bottom Actions */}
              <div className="p-2.5 sm:p-3.5 bg-white border-t shrink-0 flex gap-2 sm:gap-2.5">
                <button 
                  onClick={() => handlePrintAndClose(false)} 
                  disabled={isPrinting}
                  className="flex-1 py-3 sm:py-3.5 bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-2xl font-black text-[10px] uppercase tracking-wider transition-all disabled:opacity-50 active:scale-95"
                >
                  DON'T PRINT
                </button>
                <button 
                  onClick={() => handlePrintAndClose(true)} 
                  disabled={isPrinting}
                  className="flex-[2] py-3 sm:py-3.5 bg-green-500 hover:bg-green-600 active:scale-95 text-white rounded-2xl font-black text-xs sm:text-sm shadow-xl flex items-center justify-center gap-1.5 sm:gap-2 transition-all disabled:opacity-50"
                >
                  <Printer size={18} className="shrink-0" /> 
                  <span className="truncate">{isPrinting ? 'PRINTING TO G-8BT3...' : `PRINT & CLOSE (${printerMethod === 'bluetooth' ? 'BLUETOOTH' : 'USB'})`}</span>
                </button>
              </div>
            </div>
          </div>
        )}
        {showClearConfirm && (
           <div className="fixed inset-0 z-[250] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4 animate-in fade-in duration-200">
              <div className="bg-white p-6 rounded-[2rem] shadow-2xl max-w-sm w-full text-center border-t-4 border-red-600 space-y-4">
                <div className="w-12 h-12 bg-red-100 text-red-600 rounded-full flex items-center justify-center mx-auto shadow-inner">
                  <Trash2 size={24} />
                </div>
                <div>
                  <h2 className="text-xl font-black text-slate-900 leading-snug">Are you sure you want to reset?</h2>
                  <p className="text-xs text-slate-500 mt-2 font-semibold leading-relaxed">
                    This will reset today's revenue stats, active table orders, and bill transactions across all synced devices.
                  </p>
                </div>
                <div className="grid grid-cols-2 gap-3 pt-2">
                   <button 
                     onClick={() => setShowClearConfirm(false)} 
                     className="py-3 px-4 font-black text-xs uppercase tracking-wider bg-slate-100 hover:bg-slate-200 text-slate-600 rounded-xl transition-colors active:scale-95"
                   >
                     Cancel
                   </button>
                   <button 
                    onClick={() => { 
                      const backup = {
                        orders: JSON.parse(JSON.stringify(orders)),
                        dailyStats: { ...dailyStats },
                        transactionHistory: JSON.parse(JSON.stringify(transactionHistory)),
                        billNo: billNo,
                        timestamp: new Date().toLocaleString('en-IN', {
                          dateStyle: 'medium',
                          timeStyle: 'short'
                        })
                      };
                      setClearedBackup(backup);
                      try {
                        localStorage.setItem('rsb_cleared_backup', JSON.stringify(backup));
                      } catch (e) {}

                      setDailyStats({totalRevenue:0, totalBills:0}); 
                      setTransactionHistory([]); 
                      setOrders({});
                      clearTransactionsCloud();
                      setShowClearConfirm(false); 
                    }} 
                    className="py-3 px-4 font-black text-xs uppercase tracking-wider bg-red-600 hover:bg-red-700 text-white rounded-xl shadow-md transition-colors active:scale-95"
                   >
                     Yes, Reset
                   </button>
                </div>
              </div>
           </div>
        )}
      </div>

      <Receipt 
        items={printReceiptData?.items || activeOrderItems} 
        tableId={printReceiptData?.tableId || activeTableId} 
        floor={printReceiptData?.floor || getFloorForTable(activeTableId)}
        groupId={printReceiptData?.groupId || activeGroupId} 
        total={printReceiptData?.total ?? currentTotal} 
        billNo={printReceiptData?.billNo ?? billNo} 
        dateStr={printReceiptData?.dateStr}
        timeStr={printReceiptData?.timeStr}
        customLogo={customLogo} 
      />
    </>
  );
}
