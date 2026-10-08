'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import viDict from '../locales/vi.json';
import enDict from '../locales/en.json';

type Language = 'vi' | 'en';

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (keyPath: string) => string;
  formatCurrency: (amount: number) => string;
}

const dictionaries = {
  vi: viDict,
  en: enDict,
};

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export function LanguageProvider({ children }: { children: React.ReactNode }) {
  const [language, setLanguageState] = useState<Language>('vi');

  useEffect(() => {
    // Tải ngôn ngữ đã lưu từ localStorage hoặc Cookie
    const savedLang = localStorage.getItem('app_language') as Language;
    if (savedLang && (savedLang === 'vi' || savedLang === 'en')) {
      setLanguageState(savedLang);
    }
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    localStorage.setItem('app_language', lang);
    document.cookie = `NEXT_LOCALE=${lang}; path=/; max-age=31536000`;
  };

  // Helper hàm lấy giá trị dịch theo path dạng "nav.signIn"
  const t = (keyPath: string): string => {
    const keys = keyPath.split('.');
    let current: any = dictionaries[language];
    for (const key of keys) {
      if (current && current[key] !== undefined) {
        current = current[key];
      } else {
        // Graceful Fallback về tiếng Việt nếu key không tồn tại ở ngôn ngữ khác
        let fallback: any = dictionaries['vi'];
        for (const fk of keys) {
          if (fallback && fallback[fk] !== undefined) {
            fallback = fallback[fk];
          } else {
            return keyPath;
          }
        }
        return typeof fallback === 'string' ? fallback : keyPath;
      }
    }
    return typeof current === 'string' ? current : keyPath;
  };

  // Format tiền tệ chuẩn Native Intl API
  const formatCurrency = (amount: number): string => {
    if (language === 'en') {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: 'VND', maximumFractionDigits: 0 }).format(amount);
    }
    return `${amount.toLocaleString('vi-VN')}đ`;
  };

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t, formatCurrency }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const context = useContext(LanguageContext);
  if (!context) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
}
