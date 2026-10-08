"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BriefcaseBusiness, User, LogOut } from "lucide-react";
import { usePathname } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";
import { apiUrl } from "@/lib/api";

export default function HeaderAuth() {
  const { t } = useLanguage();
  const [user, setUser] = useState<{ fullName: string; roles: string[] } | null>(null);
  const [loading, setLoading] = useState(true);
  const pathname = usePathname();

  useEffect(() => {
    const fetchProfile = async () => {
      const token = localStorage.getItem("accessToken");
      if (!token) {
        setUser(null);
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(apiUrl("/auth/profile"), {
          headers: {
            Authorization: `Bearer ${token}`
          }
        });
        const data = await res.json();
        
        if (res.ok && data.user) {
          setUser({
            fullName: data.user.fullName || data.user.email || data.user.username,
            roles: data.user.roles || [],
          });
        } else {
          localStorage.removeItem("accessToken");
          setUser(null);
        }
      } catch (e) {
        console.error("Lỗi lấy thông tin user", e);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [pathname]); // Theo dõi pathname để cập nhật khi chuyển hướng về / sau login-success

  const handleLogout = () => {
    localStorage.removeItem("accessToken");
    // Reload lại trang để xóa cache
    window.location.reload();
  };

  if (loading) {
    return <div className="w-24 h-6 bg-white/10 animate-pulse rounded"></div>;
  }

  if (user) {
    const canAccessStaff = user.roles.some((role) => ["Staff", "Manager", "SuperAdmin"].includes(role));
    // Lấy tên cuối cùng để hiển thị cho gọn (vd: "Nguyễn Văn A" -> "A")
    const nameParts = user.fullName.split(" ");
    let shortName = nameParts[nameParts.length - 1];
    
    // Nếu tên quá dài, cắt bớt và thêm ...
    if(shortName.length > 10) {
      shortName = shortName.substring(0, 8) + '...';
    }

    return (
      <div className="relative group">
        <div className="flex items-center gap-2 cursor-pointer bg-white/10 px-3 py-1.5 rounded-full hover:bg-white/20 transition-colors">
          <div className="w-6 h-6 rounded-full bg-gradient-to-tr from-[var(--color-secondary)] to-orange-500 text-black flex items-center justify-center font-bold text-xs">
            {shortName.charAt(0).toUpperCase()}
          </div>
          <span className="text-white font-bold text-sm tracking-wide uppercase">{shortName}</span>
        </div>
        
        {/* Dropdown Menu */}
        <div className="absolute right-0 top-full mt-2 w-48 bg-[#0b1021] border border-gray-700 rounded-md shadow-lg opacity-0 invisible group-hover:opacity-100 group-hover:visible transition-all duration-200 z-50">
          {canAccessStaff && (
            <Link href="/staff" className="flex items-center gap-3 px-4 py-3 text-sm text-gray-300 hover:bg-white/10 hover:text-white transition-colors border-b border-gray-700">
              <BriefcaseBusiness className="w-4 h-4" />
              Quầy nhân viên
            </Link>
          )}
          <Link href="/profile" className="flex items-center gap-3 px-4 py-3 text-sm text-gray-300 hover:bg-white/10 hover:text-white transition-colors border-b border-gray-700">
            <User className="w-4 h-4" />
            Thông tin cá nhân
          </Link>
          <button 
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-4 py-3 text-sm text-gray-300 hover:bg-white/10 hover:text-white transition-colors text-left"
          >
            <LogOut className="w-4 h-4" />
            Đăng xuất
          </button>
        </div>
      </div>
    );
  }

  return (
    <Link href={`/login?returnUrl=${encodeURIComponent(pathname)}`} className="flex items-center gap-2 hover:text-[var(--color-secondary)] transition-colors font-medium whitespace-nowrap shrink-0">
      <User className="w-5 h-5 shrink-0" />
      <span className="whitespace-nowrap">{t('nav.signIn')}</span>
    </Link>
  );
}
