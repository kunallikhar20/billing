import React from 'react';
import { OrderItem } from '../types';
import { RESTAURANT_INFO } from '../constants';

interface ReceiptProps {
  items: OrderItem[];
  tableId: string;
  floor?: string;
  groupId: number;
  total: number;
  billNo: number;
  dateStr?: string;
  timeStr?: string;
  preview?: boolean;
  customLogo?: string | null;
}

const Receipt: React.FC<ReceiptProps> = ({ items, tableId, floor, groupId, total, billNo, dateStr: propDateStr, timeStr: propTimeStr, preview = false, customLogo }) => {
  const now = new Date();

  const day = String(now.getDate()).padStart(2, '0');
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const year = now.getFullYear();
  const dateStr = propDateStr || `${day}/${month}/${year}`;

  const timeStr = propTimeStr || `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const displayBillNo = String(billNo ?? 1).padStart(2, '0');

  const isParcelTable = tableId === 'PARCEL' || tableId === 'PARCEL_GF' || tableId === 'PARCEL_1F';
  const isSpecialTable = tableId === 'SPECIAL' || tableId === 'SPECIAL_GF' || tableId === 'SPECIAL_1F';
  let tableDisplay = (isParcelTable || isSpecialTable || tableId === 'ONLINE' || tableId === 'ZOMATO') ? '' : tableId;
  if (groupId > 1 && tableDisplay) tableDisplay += `-${groupId}`;

  const floorCode = floor === 'Ground Floor' ? 'GF' : floor === '1st Floor' ? '1F' : floor === '2nd Floor' ? '2F' : floor;
  const tableLabel = tableDisplay
    ? `TABLE: ${tableDisplay}${floorCode ? ` (${floorCode})` : ''}`
    : isParcelTable
    ? tableId === 'PARCEL_GF'
      ? 'TABLE: PARCEL (GF)'
      : tableId === 'PARCEL_1F'
      ? 'TABLE: PARCEL (1F)'
      : 'TABLE: PARCEL'
    : isSpecialTable
    ? tableId === 'SPECIAL_GF'
      ? 'TABLE: SPECIAL (GF)'
      : tableId === 'SPECIAL_1F'
      ? 'TABLE: SPECIAL (1F)'
      : 'TABLE: SPECIAL'
    : tableId === 'ONLINE' || tableId === 'ZOMATO'
    ? 'TABLE: ZOMATO / SWIGGY'
    : '';

  return (
    <div
      className={`${preview ? 'shadow-none' : 'print-only'} bg-white w-[80mm] px-[4mm] py-[4mm] box-border text-black leading-[1.35] mx-auto select-text`}
      style={{ fontFamily: '"Courier New", Courier, monospace' }}
    >
      {/* 1. Centered Logo */}
      <div className="w-full flex items-center justify-center mb-5">
        <div className="w-[40mm] h-[40mm] flex items-center justify-center">
          {customLogo ? (
            <img
              src={customLogo}
              alt="Restaurant Logo"
              className="w-[40mm] h-[40mm] object-contain grayscale contrast-[1.85]"
            />
          ) : (
            <svg viewBox="0 0 160 160" className="w-[40mm] h-[40mm] text-black" aria-label="Ravi Saoji Family Restaurant Logo">
              <circle cx="80" cy="80" r="74" fill="#ffffff" stroke="currentColor" strokeWidth="6.5" />
              <circle cx="80" cy="80" r="63" fill="none" stroke="currentColor" strokeWidth="2.8" />
              <text x="80" y="47" textAnchor="middle" fontSize="14.5" fontWeight="900" fill="currentColor" fontFamily="Courier New, Courier, monospace">
                RAVI SAOJI
              </text>
              <text x="80" y="89" textAnchor="middle" fontSize="42" fontWeight="900" fill="currentColor" fontFamily="Courier New, Courier, monospace">
                RS
              </text>
              <rect x="38" y="102" width="84" height="3" fill="currentColor" />
              <text x="80" y="120" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor" fontFamily="Courier New, Courier, monospace">
                FAMILY RESTAURANT
              </text>
            </svg>
          )}
        </div>
      </div>

      {/* 2. Uniform-Font Centered Heading */}
      <div className="text-center mb-2.5" style={{ fontFamily: '"Courier New", Courier, monospace' }}>
        <h1 className="text-[15px] font-bold uppercase tracking-normal leading-tight text-black">
          {RESTAURANT_INFO.name}
        </h1>
        <h2 className="text-[12px] font-bold uppercase tracking-normal leading-tight text-black mt-0.5">
          {RESTAURANT_INFO.subName}
        </h2>
        <p className="text-[10.5px] font-normal text-black leading-snug mt-1 px-2">
          {RESTAURANT_INFO.address}
        </p>
        <p className="text-[10.5px] font-bold text-black leading-snug mt-0.5">
          Tel: {RESTAURANT_INFO.phone1} / {RESTAURANT_INFO.phone2}
        </p>
      </div>

      <div className="border-t border-dashed border-black my-2" />

      {/* 3. Bill Metadata (Strictly Aligned Left & Right) */}
      <div className="text-[11px] font-bold text-black uppercase space-y-0.5 my-1.5" style={{ fontFamily: '"Courier New", Courier, monospace' }}>
        <div className="flex justify-between items-baseline gap-2">
          <span className="whitespace-nowrap">BILL NO: {displayBillNo}</span>
          <span className="whitespace-nowrap text-right">TIME: {timeStr}</span>
        </div>
        <div className="flex justify-between items-baseline gap-2">
          <span className="whitespace-nowrap">{tableLabel}</span>
          <span className="whitespace-nowrap text-right">DATE: {dateStr}</span>
        </div>
      </div>

      <div className="border-t border-dashed border-black my-2" />

      {/* 4. Fixed-Width Aligned Items Table */}
      <table
        className="w-full table-fixed border-collapse text-black text-[11px]"
        style={{ fontFamily: '"Courier New", Courier, monospace' }}
      >
        <thead>
          <tr className="border-b border-dashed border-black font-bold uppercase">
            <th className="w-[56%] text-left py-1 pr-1.5 font-bold">ITEM</th>
            <th className="w-[14%] text-right py-1 px-1 font-bold">QTY</th>
            <th className="w-[30%] text-right py-1 pl-1 font-bold">AMOUNT</th>
          </tr>
        </thead>
        <tbody>
          {items.map((item, idx) => {
            const qty = Number(item.quantity || 0);
            const lineTotal = Number(item.price || 0) * qty;
            return (
              <tr key={idx} className="align-top">
                <td className="py-1 pr-1.5 text-left break-words leading-snug font-medium">
                  <span>{item.name}</span>
                  {item.variant && item.variant !== 'Add' && (
                    <span className="ml-1">({item.variant})</span>
                  )}
                </td>
                <td className="py-1 px-1 text-right tabular-nums whitespace-nowrap font-medium">
                  {qty}
                </td>
                <td className="py-1 pl-1 text-right tabular-nums whitespace-nowrap font-medium">
                  Rs. {lineTotal}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="border-t-2 border-double border-black my-2" />

      {/* 5. Grand Total */}
      <div
        className="flex justify-between items-baseline py-1 text-[13px] font-bold uppercase text-black"
        style={{ fontFamily: '"Courier New", Courier, monospace' }}
      >
        <span className="whitespace-nowrap">TOTAL AMOUNT:</span>
        <span className="tabular-nums whitespace-nowrap text-right">Rs. {Number(total || 0)}</span>
      </div>

      <div className="border-t-2 border-double border-black my-2" />

      {/* 6. Centered Footer */}
      <div
        className="text-center space-y-0.5 pt-2 pb-3 text-black"
        style={{ fontFamily: '"Courier New", Courier, monospace' }}
      >
        <p className="text-[11px] font-bold uppercase tracking-normal">THANK YOU! VISIT AGAIN</p>
        <p className="text-[10px] font-normal pt-1">Software by {RESTAURANT_INFO.devName}</p>
        <p className="text-[10px] font-bold">{RESTAURANT_INFO.devContact}</p>
      </div>
    </div>
  );
};

export default Receipt;
