
import React from 'react';
import { X, ArrowLeft, Plus, Minus, RotateCcw } from 'lucide-react';

export type NumberPadMode = 'QTY_SET' | 'QTY_DELTA' | 'PRICE_MOD';

interface NumberPadProps {
  initialValue: number;
  itemName: string;
  title?: string;
  mode: NumberPadMode;
  onAction: (value: number, action: 'ADD' | 'SUBTRACT' | 'SET') => void;
  onCancel: () => void;
}

const NumberPad: React.FC<NumberPadProps> = ({ initialValue, itemName, title, mode, onAction, onCancel }) => {
  const [value, setValue] = React.useState<string>('');

  const handleNumClick = (num: string) => {
    if (value.length >= 6) return;
    setValue(prev => (prev === '0' ? num : prev + num));
  };

  const handleBackspace = () => {
    setValue(prev => prev.slice(0, -1));
  };

  const handleClear = () => {
    setValue('');
  };

  const handleAction = (action: 'ADD' | 'SUBTRACT' | 'SET') => {
    const numVal = parseInt(value || '0', 10);
    onAction(numVal, action);
  };

  return (
    <div className="fixed inset-0 z-[400] flex items-center justify-center bg-black/60 backdrop-blur-sm p-2.5 sm:p-4 animate-in fade-in duration-200">
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl w-full max-w-sm max-h-[94dvh] overflow-y-auto flex flex-col border border-gray-200">
        
        {/* Header - Simple & Basic */}
        <div className="bg-gray-100 p-3 sm:p-4 border-b border-gray-200 flex justify-between items-center shrink-0">
          <div className="flex-1 min-w-0 pr-2">
            <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest leading-none mb-1">
              {title || (mode === 'PRICE_MOD' ? 'ENTER PRICE' : 'QUANTITY')}
            </h3>
            <p className="text-gray-800 font-black truncate text-sm sm:text-base leading-tight">
              {itemName}
            </p>
          </div>
          <button onClick={onCancel} className="p-2 text-gray-400 hover:text-gray-600 transition-colors shrink-0">
            <X size={20} />
          </button>
        </div>

        {/* Display Area */}
        <div className="p-3 sm:p-4 bg-white">
          <div className="bg-gray-50 rounded-2xl p-3 sm:p-4 border-2 border-gray-100 text-right">
            <span className={`text-3xl sm:text-4xl font-black tabular-nums ${value ? 'text-gray-900' : 'text-gray-300'}`}>
              {value || '0'}
            </span>
          </div>
        </div>

        {/* Basic Pad Grid */}
        <div className="px-3 sm:px-4 pb-3 sm:pb-4 grid grid-cols-4 gap-1.5 sm:gap-2">
          {/* Numbers */}
          <div className="col-span-3 grid grid-cols-3 gap-1.5 sm:gap-2">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map(num => (
              <button
                key={num}
                onClick={() => handleNumClick(num.toString())}
                className="h-12 sm:h-14 bg-white border border-gray-200 rounded-xl text-lg sm:text-xl font-bold text-gray-700 hover:bg-gray-50 active:scale-95 transition-all shadow-sm"
              >
                {num}
              </button>
            ))}
            <button
              onClick={handleClear}
              className="h-12 sm:h-14 bg-gray-50 border border-gray-200 rounded-xl text-gray-400 flex items-center justify-center hover:bg-gray-100 active:scale-95 transition-all"
            >
              <RotateCcw size={18} />
            </button>
            <button
              onClick={() => handleNumClick('0')}
              className="h-12 sm:h-14 bg-white border border-gray-200 rounded-xl text-lg sm:text-xl font-bold text-gray-700 hover:bg-gray-50 active:scale-95 transition-all shadow-sm"
            >
              0
            </button>
            <button
              onClick={handleBackspace}
              className="h-12 sm:h-14 bg-gray-50 border border-gray-200 rounded-xl text-gray-400 flex items-center justify-center hover:bg-gray-100 active:scale-95 transition-all"
            >
              <ArrowLeft size={18} />
            </button>
          </div>

          {/* Side Controls */}
          <div className="col-span-1 flex flex-col gap-1.5 sm:gap-2">
            <button 
              onClick={() => handleAction('SUBTRACT')}
              className="flex-1 bg-red-500 text-white rounded-xl flex items-center justify-center hover:bg-red-600 active:scale-95 transition-all shadow-md shadow-red-200"
            >
              <Minus size={22} strokeWidth={3} />
            </button>
            <button 
              onClick={() => handleAction('ADD')}
              className="flex-1 bg-blue-500 text-white rounded-xl flex items-center justify-center hover:bg-blue-600 active:scale-95 transition-all shadow-md shadow-blue-200"
            >
              <Plus size={22} strokeWidth={3} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default NumberPad;
