'use client';

import React, { useState, useRef, useEffect } from 'react';
import { useLanguage } from '@/context/LanguageContext';
import { ChevronDown } from 'lucide-react';

// SVG lá cờ Việt Nam (Vuông bo tròn sắc nét trên mọi hệ điều hành)
function FlagVN() {
  return (
    <svg className="w-5 h-3.5 rounded-[2px] shadow-sm shrink-0 object-cover" viewBox="0 0 30 20" fill="none">
      <rect width="30" height="20" fill="#DA251D" />
      <polygon points="15,4 17.65,12.15 10.76,7.15 19.24,7.15 12.35,12.15" fill="#FFFF00" />
    </svg>
  );
}

// SVG lá cờ Mỹ (Vuông bo tròn sắc nét)
function FlagUS() {
  return (
    <svg className="w-5 h-3.5 rounded-[2px] shadow-sm shrink-0 object-cover" viewBox="0 0 30 20" fill="none">
      <rect width="30" height="20" fill="#B22234" />
      <path d="M0,3.08h30M0,6.15h30M0,9.23h30M0,12.31h30M0,15.38h30M0,18.46h30" stroke="#FFFFFF" strokeWidth="1.54" />
      <rect width="12" height="10.77" fill="#3C3B6E" />
      <circle cx="2" cy="2" r="0.6" fill="#FFF" />
      <circle cx="6" cy="2" r="0.6" fill="#FFF" />
      <circle cx="10" cy="2" r="0.6" fill="#FFF" />
      <circle cx="4" cy="5.3" r="0.6" fill="#FFF" />
      <circle cx="8" cy="5.3" r="0.6" fill="#FFF" />
      <circle cx="2" cy="8.6" r="0.6" fill="#FFF" />
      <circle cx="6" cy="8.6" r="0.6" fill="#FFF" />
      <circle cx="10" cy="8.6" r="0.6" fill="#FFF" />
    </svg>
  );
}

export default function LanguageSelector() {
  const { language, setLanguage } = useLanguage();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="relative inline-block text-left shrink-0" ref={dropdownRef}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 px-3 py-1.5 rounded-lg bg-gray-800/90 hover:bg-gray-700/90 border border-gray-700/80 text-xs font-bold text-white transition-all shadow-md active:scale-95 whitespace-nowrap"
      >
        {language === 'vi' ? (
          <>
            <FlagVN />
            <span>VN</span>
          </>
        ) : (
          <>
            <FlagUS />
            <span>ENG</span>
          </>
        )}
        <ChevronDown size={13} className={`transition-transform duration-200 text-gray-400 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-36 rounded-xl bg-gray-900/95 border border-gray-700 shadow-2xl z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150 backdrop-blur-md">
          <button
            onClick={() => {
              setLanguage('vi');
              setIsOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
              language === 'vi' ? 'bg-yellow-500/20 text-yellow-400' : 'text-gray-300 hover:bg-gray-800'
            }`}
          >
            <FlagVN />
            <span>Tiếng Việt</span>
          </button>

          <button
            onClick={() => {
              setLanguage('en');
              setIsOpen(false);
            }}
            className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-bold transition-colors whitespace-nowrap ${
              language === 'en' ? 'bg-yellow-500/20 text-yellow-400' : 'text-gray-300 hover:bg-gray-800'
            }`}
          >
            <FlagUS />
            <span>English</span>
          </button>
        </div>
      )}
    </div>
  );
}
