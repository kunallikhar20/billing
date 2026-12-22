
import React, { useState } from 'react';
import { X, Check, Delete, Space, RotateCcw } from 'lucide-react';

interface MarathiKeyboardProps {
  initialValue: string;
  title: string;
  onConfirm: (value: string) => void;
  onCancel: () => void;
}

const MarathiKeyboard: React.FC<MarathiKeyboardProps> = ({ initialValue, title, onConfirm, onCancel }) => {
  const [value, setValue] = useState(initialValue);

  const keyRows = [
    ['अ', 'आ', 'इ', 'ई', 'उ', 'ऊ', 'ए', 'ऐ', 'ओ', 'औ', 'अं', 'अः'],
    ['क', 'ख', 'ग', 'घ', 'ङ', 'च', 'छ', 'ज', 'झ', 'ञ'],
    ['ट', 'ठ', 'ड', 'ढ', 'ण', 'त', 'थ', 'द', 'ध', 'न'],
    ['प', 'फ', 'ब', 'भ', 'म', 'य', 'र', 'ल', 'व', 'श'],
    ['ष', 'स', 'ह', 'ळ', 'क्ष', 'ज्ञ', 'ा', 'ि', 'ी', 'ु'],
    ['ू', 'े', 'ै', 'ो', 'ौ', 'ं', 'ः', '्', '।', '़']
  ];

  const handleKeyClick = (key: string) => {
    setValue(prev => prev + key);
  };

  const handleBackspace = () => {
    setValue(prev => prev.slice(0, -1));
  };

  return (
    <div className="fixed inset-0 z-[500] flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
      <div className="bg-white rounded-[2rem] shadow-2xl w-full max-w-2xl overflow-hidden flex flex-col border border-gray-200">
        <div className="bg-gray-100 p-4 border-b flex justify-between items-center">
          <div>
            <h3 className="text-[10px] font-bold text-gray-500 uppercase tracking-widest">{title}</h3>
            <p className="text-gray-800 font-black truncate text-base">{value || 'मराठीत टाइप करा...'}</p>
          </div>
          <button onClick={onCancel} className="p-2 text-gray-400 hover:text-gray-600">
            <X size={24} />
          </button>
        </div>

        <div className="p-4 bg-gray-50">
          <div className="bg-white rounded-2xl p-4 border-2 border-gray-100 text-left mb-4 min-h-[60px] flex items-center">
            <span className={`text-2xl font-bold ${value ? 'text-gray-900' : 'text-gray-300'}`}>
              {value || 'येथे मजकूर दिसेल...'}
            </span>
          </div>

          <div className="flex flex-col gap-1.5">
            {keyRows.map((row, rowIndex) => (
              <div key={rowIndex} className="flex justify-center gap-1">
                {row.map(key => (
                  <button
                    key={key}
                    onClick={() => handleKeyClick(key)}
                    className="h-10 flex-1 max-w-[44px] bg-white border border-gray-200 rounded-lg text-lg font-bold text-gray-700 hover:bg-gray-50 active:scale-95 transition-all shadow-sm"
                  >
                    {key}
                  </button>
                ))}
              </div>
            ))}
            
            <div className="flex justify-center gap-2 mt-2">
              <button 
                onClick={() => setValue(prev => prev + ' ')}
                className="h-12 flex-1 bg-white border border-gray-200 rounded-xl flex items-center justify-center hover:bg-gray-50 active:scale-95 shadow-sm"
              >
                <Space size={20} />
              </button>
              <button 
                onClick={handleBackspace}
                className="h-12 px-6 bg-gray-100 border border-gray-200 rounded-xl text-gray-600 flex items-center justify-center hover:bg-gray-200 active:scale-95 shadow-sm"
              >
                <Delete size={20} />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mt-6">
            <button 
              onClick={() => setValue('')}
              className="h-12 bg-red-50 text-red-600 rounded-xl font-bold flex items-center justify-center gap-2"
            >
              <RotateCcw size={18} /> CLEAR
            </button>
            <button 
              onClick={() => onConfirm(value)}
              className="h-12 bg-emerald-500 text-white rounded-xl font-black flex items-center justify-center gap-2 shadow-lg shadow-emerald-200"
            >
              <Check size={20} strokeWidth={3} /> DONE
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default MarathiKeyboard;
