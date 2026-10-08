import type { Metadata } from 'next';
import './globals.css';
import React from 'react';
import { LanguageProvider } from '@/context/LanguageContext';
import { apiUrl } from '@/lib/api';
import AppChrome from '@/components/AppChrome';

export const metadata: Metadata = {
  title: 'Haibao Cinema - Đặt Vé Xem Phim Nhanh',
  description: 'Hệ thống đặt vé xem phim số 1 Việt Nam',
};

export default async function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  let groupedCinemas = [];
  try {
    const res = await fetch(apiUrl('/cinemas'), { next: { revalidate: 3600 } });
    if(res.ok) {
      groupedCinemas = await res.json();
    }
  } catch(e) {
    console.error("Fetch cinemas failed in layout", e);
  }

  return (
    <html lang="vi" className="dark">
      <body className="bg-[var(--color-primary)] text-white min-h-screen flex flex-col">
        
        <LanguageProvider>
          <AppChrome groupedCinemas={groupedCinemas}>{children}</AppChrome>
        </LanguageProvider>
      </body>
    </html>
  );
}
