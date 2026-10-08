"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { User, Lock, Ticket, LogOut } from "lucide-react";
import { apiUrl } from "@/lib/api";

export default function ProfileLayout({ children }: { children: React.ReactNode }) {
  const [profile, setProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    const fetchProfile = async () => {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        router.push("/login");
        return;
      }

      try {
        const res = await fetch(apiUrl("/users/me"), {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });
        
        if (!res.ok) {
          localStorage.removeItem("accessToken");
          router.push("/login");
          return;
        }

        const data = await res.json();
        setProfile(data);
      } catch (error) {
        console.error("Failed to fetch profile", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [router]);

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    window.location.href = "/";
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0b1021] flex items-center justify-center pt-20">
        <div className="w-12 h-12 border-4 border-[var(--color-secondary)] border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  const customerProfile = profile?.customerProfile;
  const rank = customerProfile?.membershipRank || "Khách mới";
  const points = customerProfile?.currentPoints || 0;
  
  // Dữ liệu động từ Backend
  const nextTierPoints = customerProfile?.nextTierPoints || 2000;
  const progressPercent = Math.min((points / nextTierPoints) * 100, 100);

  return (
    <div className="min-h-screen bg-[#0b1021] pt-28 pb-20 px-4">
      <div className="max-w-6xl mx-auto flex flex-col md:flex-row gap-8">
        
        {/* Sidebar */}
        <div className="w-full md:w-1/4 space-y-6">
          {/* C'Friends Card */}
          <div className="bg-gradient-to-b from-[#1a1f3c] to-[#0b1021] border border-gray-700 rounded-xl p-6 shadow-2xl relative overflow-hidden">
            {/* Họa tiết nền */}
            <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--color-secondary)] opacity-10 rounded-full blur-3xl translate-x-10 -translate-y-10"></div>
            
            <div className="flex items-center gap-4 mb-6 relative z-10">
              <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[var(--color-secondary)] to-orange-500 flex items-center justify-center text-black text-2xl font-bold shadow-lg">
                {profile?.fullName?.charAt(0).toUpperCase() || "U"}
              </div>
              <div>
                <h3 className="text-white font-bold text-lg">{profile?.fullName}</h3>
                <span className="text-xs text-gray-400">Thành viên HaiBao Cinema</span>
              </div>
            </div>

            <div className="bg-gradient-to-r from-yellow-400 to-yellow-600 rounded-md py-2 px-4 mb-4 text-center font-bold text-black uppercase tracking-wider shadow-md">
              {rank}
            </div>

            <div className="space-y-2 relative z-10">
              <div className="flex justify-between text-sm">
                <span className="text-gray-300">Tích điểm</span>
                <span className="text-[var(--color-secondary)] font-bold">{points} / {nextTierPoints}</span>
              </div>
              <div className="w-full bg-gray-700 rounded-full h-2.5 overflow-hidden">
                <div 
                  className="bg-[var(--color-secondary)] h-2.5 rounded-full transition-all duration-1000 ease-out" 
                  style={{ width: `${progressPercent}%` }}
                ></div>
              </div>
            </div>
          </div>

          {/* Navigation Menu */}
          <div className="bg-[#1a1f3c] border border-gray-700 rounded-xl p-4 shadow-xl">
            <nav className="space-y-2">
              <Link 
                href="/profile" 
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                  pathname === "/profile" 
                    ? "bg-[var(--color-secondary)] text-black font-bold" 
                    : "text-gray-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <User className="w-5 h-5" />
                Thông tin cá nhân
              </Link>

              <Link 
                href="/profile/password" 
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                  pathname === "/profile/password" 
                    ? "bg-[var(--color-secondary)] text-black font-bold" 
                    : "text-gray-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Lock className="w-5 h-5" />
                Đổi mật khẩu
              </Link>

              <Link 
                href="/profile/bookings" 
                className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                  pathname === "/profile/bookings" 
                    ? "bg-[var(--color-secondary)] text-black font-bold" 
                    : "text-gray-300 hover:bg-white/5 hover:text-white"
                }`}
              >
                <Ticket className="w-5 h-5" />
                Lịch sử mua vé
              </Link>

              <div className="h-px bg-gray-700 my-2"></div>

              <button 
                onClick={handleLogout}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-red-400 hover:bg-red-400/10 transition-colors text-left"
              >
                <LogOut className="w-5 h-5" />
                Đăng xuất
              </button>
            </nav>
          </div>
        </div>

        {/* Main Content Area */}
        <div className="w-full md:w-3/4">
          <div className="bg-[#1a1f3c] border border-gray-700 rounded-xl p-8 shadow-xl min-h-[500px]">
            {children}
          </div>
        </div>

      </div>
    </div>
  );
}
