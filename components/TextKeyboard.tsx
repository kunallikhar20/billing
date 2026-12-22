
import React, { useState } from 'react';
import { X, ArrowLeft, Check, Delete, Space, RotateCcw } from 'lucide-react';

interface TextKeyboardProps {
  initialValue: string;
  title: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
}

const TextKeyboard: React.FC<TextKeyboardProps> = ({ initialValue, title, onConfirm, onCancel }) => {
  const [value, setValue] = useState(initialValue);
  const [isCaps, setIsCaps] = useState(true);

  const keys = [
    ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
    ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
    ['Z', 'X', 'C', 'V', 'B', 'N', 'M']
  ];

  const handleKeyClick = (key: string) => {
    const char = isCaps ? key.toUpperCase() : key.toLowerCase();
    setValue(prev => prev + char);
  };

  const handleBackspace = () => {
    setValue(prev => prev.slice(0, -1));
  };

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/60 backdrop-blur-sm p-2 sm:p-4">
      <div className="bg-white rounded-2xl sm:rounded-[2rem] shadow-2xl w-full max-w-2xl max-h-[94dvh] overflow-y-auto flex flex-col border border-gray-200">
        <div className="bg-gray-100 p-3 sm:p-4 border-b flex justify-between items-center">
          <div className="min-w-0 pr-2">
            <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{title}</h3>
            <p className="text-gray-800 font-black truncate text-sm sm:text-base">{value || 'Type something...'}</p>
          </div>
          <button type="button" onClick={onCancel} className="p-2 text-gray-400 hover:text-gray-600 shrink-0">
            <X size={22} />
          </button>
        </div>

        <div className="p-3 sm:p-6 bg-gray-50">
          <div className="bg-white rounded-xl sm:rounded-2xl p-3 sm:p-6 border-2 border-gray-100 text-left mb-4 sm:mb-6 min-h-[56px] sm:min-h-[80px] flex items-center">
            <span className={`text-xl sm:text-3xl font-bold break-all ${value ? 'text-gray-900' : 'text-gray-300'}`}>
              {value || 'Start typing...'}
            </span>
          </div>

          <div className="flex flex-col gap-1.5 sm:gap-2">
            {keys.map((row, rowIndex) => (
              <div key={rowIndex} className="flex justify-center gap-1 sm:gap-2">
                {row.map(key => (
                  <button
                    type="button"
                    key={key}
                    onClick={() => handleKeyClick(key)}
                    className="h-11 sm:h-14 flex-1 max-w-[50px] bg-white border border-gray-200 rounded-lg sm:rounded-xl text-sm sm:text-lg font-bold text-gray-700 hover:bg-gray-50 active:scale-95 transition-all shadow-sm"
                  >
                    {isCaps ? key.toUpperCase() : key.toLowerCase()}
                  </button>
                ))}
              </div>
            ))}
            
            <div className="flex justify-center gap-1.5 sm:gap-2 mt-1.5 sm:mt-2">
              <button 
                type="button"
                onClick={() => setIsCaps(!isCaps)}
                className={`h-11 sm:h-14 px-3 sm:px-6 rounded-lg sm:rounded-xl text-xs sm:text-base font-bold transition-all shadow-sm ${isCaps ? 'bg-slate-800 text-white' : 'bg-white text-gray-700 border border-gray-200'}`}
              >
                ABC
              </button>
              <button 
                type="button"
                onClick={() => setValue(prev => prev + ' ')}
                className="h-11 sm:h-14 flex-1 bg-white border border-gray-200 rounded-lg sm:rounded-xl flex items-center justify-center hover:bg-gray-50 active:scale-95 shadow-sm"
              >
                <Space size={18} />
              </button>
              <button 
                type="button"
                onClick={handleBackspace}
                className="h-11 sm:h-14 px-3 sm:px-6 bg-gray-100 border border-gray-200 rounded-lg sm:rounded-xl text-gray-600 flex items-center justify-center hover:bg-gray-200 active:scale-95 shadow-sm"
              >
                <Delete size={18} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 sm:gap-4 mt-4 sm:mt-6">
            <button 
              type="button"
              onClick={() => setValue('')}
              className="h-12 sm:h-14 bg-red-50 text-red-600 rounded-xl font-bold text-xs sm:text-base flex items-center justify-center gap-2"
            >
              <RotateCcw size={16} /> CLEAR
            </button>
            <button 
              type="button"
              onClick={() => onConfirm(value)}
              className="h-12 sm:h-14 bg-emerald-500 text-white rounded-xl font-black text-xs sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-emerald-200"
            >
              <Check size={18} strokeWidth={3} /> DONE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default TextKeyboard;
