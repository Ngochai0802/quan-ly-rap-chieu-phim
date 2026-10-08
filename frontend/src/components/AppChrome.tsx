"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import HeaderSearch from "@/components/HeaderSearch";
import HeaderAuth from "@/components/HeaderAuth";
import TrailerModal from "@/components/TrailerModal";
import ChatWidget from "@/components/chat/ChatWidget";
import HeaderNav from "@/components/HeaderNav";
import LanguageSelector from "@/components/LanguageSelector";

export default function AppChrome({
  children,
  groupedCinemas,
}: {
  children: React.ReactNode;
  groupedCinemas: any[];
}) {
  const pathname = usePathname();
  const isStaffArea = pathname?.startsWith("/staff");

  if (isStaffArea) {
    return <>{children}</>;
  }

  return (
    <>
      <header className="fixed top-0 left-0 w-full z-50 bg-[var(--color-primary)]/90 backdrop-blur-md border-b border-[var(--color-border)]">
        <div className="container mx-auto px-4 h-20 flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2 cursor-pointer shrink-0 mr-4 xl:mr-8">
            <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-[var(--color-secondary)] to-orange-500 flex items-center justify-center font-bold text-black text-xl">
              H
            </div>
            <span className="text-2xl font-black tracking-wider text-[var(--color-secondary)]">HAIBAO</span>
            <span className="text-2xl font-black tracking-wider text-white">CINEMA</span>
          </Link>

          <HeaderNav />

          <div className="flex items-center gap-3 xl:gap-4 shrink-0">
            <HeaderSearch />
            <HeaderAuth />
            <LanguageSelector />
          </div>
        </div>
      </header>

      <main className="flex-grow pt-20">{children}</main>

      <TrailerModal />

      <footer className="bg-[#0f1325] border-t border-[var(--color-border)] pt-16 pb-8 mt-20">
        <div className="container mx-auto px-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 mb-12">
            <div>
              <Link href="/" className="flex items-center gap-2 mb-6 inline-flex cursor-pointer">
                <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[var(--color-secondary)] to-orange-500 flex items-center justify-center font-bold text-black">H</div>
                <span className="text-xl font-black text-[var(--color-secondary)]">HAIBAO</span>
              </Link>
              <p className="text-sm text-gray-400 mb-6 italic">BE HAPPY, BE A STAR</p>
              <div className="flex flex-col gap-3">
                <button className="bg-[var(--color-secondary)] text-black font-bold py-2 rounded text-sm hover:bg-yellow-500 uppercase">Mua Vé</button>
                <button className="border border-[var(--color-secondary)] text-[var(--color-secondary)] font-bold py-2 rounded text-sm hover:bg-[var(--color-secondary)] hover:text-black uppercase transition-colors">Mua Bắp Nước</button>
              </div>
            </div>

            <div>
              <h4 className="font-bold text-lg mb-6 uppercase text-white">Tài Khoản</h4>
              <ul className="space-y-3 text-sm text-gray-400">
                <li><Link href="/login" className="hover:text-[var(--color-secondary)]">Đăng nhập</Link></li>
                <li><Link href="/register" className="hover:text-[var(--color-secondary)]">Đăng ký</Link></li>
                <li><Link href="/membership" className="hover:text-[var(--color-secondary)]">Membership</Link></li>
              </ul>
              <h4 className="font-bold text-lg mb-6 mt-8 uppercase text-white">Xem Phim</h4>
              <ul className="space-y-3 text-sm text-gray-400">
                <li><Link href="/movies?status=NOW_SHOWING" className="hover:text-[var(--color-secondary)]">Phim đang chiếu</Link></li>
                <li><Link href="/movies?status=COMING_SOON" className="hover:text-[var(--color-secondary)]">Phim sắp chiếu</Link></li>
                <li><Link href="/showtimes/special" className="hover:text-[var(--color-secondary)]">Suất chiếu đặc biệt</Link></li>
              </ul>
            </div>

            <div>
              <h4 className="font-bold text-lg mb-6 uppercase text-white">Hệ Thống Rạp</h4>
              <ul className="space-y-3 text-sm text-gray-400 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
                <li><Link href="/cinemas" className="hover:text-[var(--color-secondary)] block text-white font-medium mb-2">Tất cả hệ thống rạp</Link></li>

                {groupedCinemas.length > 0 ? (
                  groupedCinemas.map((group: any) => (
                    <React.Fragment key={group.city}>
                      <li className="mt-4 text-[var(--color-secondary)] font-bold">{group.city}</li>
                      {group.cinemas.map((cinema: any) => (
                        <li key={cinema.id}>
                          <Link href={`/cinemas/${cinema.id}`} className="hover:text-[var(--color-secondary)] transition-colors block">
                            {cinema.name}
                          </Link>
                        </li>
                      ))}
                    </React.Fragment>
                  ))
                ) : (
                  <li className="text-gray-500 italic">Hệ thống đang cập nhật rạp...</li>
                )}
              </ul>
            </div>
          </div>

          <div className="border-t border-[var(--color-border)] pt-8 flex flex-col md:flex-row justify-between items-center text-xs text-gray-500">
            <p>© 2026 HAIBAO CINEMA. All rights reserved.</p>
            <div className="flex gap-4 mt-4 md:mt-0">
              <a href="#" className="hover:text-white">Chính sách bảo mật</a>
              <a href="#" className="hover:text-white">Điều khoản sử dụng</a>
            </div>
          </div>
        </div>
      </footer>

      <ChatWidget />
    </>
  );
}
