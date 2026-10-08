"use client";

import Link from "next/link";
import { Film } from "lucide-react";

interface AuthContainerProps {
  children: React.ReactNode;
  activeTab: "login" | "register";
}

export default function AuthContainer({ children, activeTab }: AuthContainerProps) {
  return (
    <div className="flex min-h-screen bg-[var(--color-bg-dark)] mt-[-80px] pt-20">
      {/* Left Form Area (White Background) */}
      <div className="w-full lg:w-[45%] xl:w-[40%] bg-white flex flex-col shadow-2xl relative z-10">
        
        {/* Tabs */}
        <div className="flex border-b border-gray-200">
          <Link
            href="/login"
            className={`flex-1 text-center py-5 font-bold uppercase text-sm tracking-wider transition-colors ${
              activeTab === "login" 
                ? "bg-[var(--color-bg-dark)] text-white" 
                : "bg-white text-black hover:bg-gray-100"
            }`}
          >
            Đăng nhập
          </Link>
          <Link
            href="/register"
            className={`flex-1 text-center py-5 font-bold uppercase text-sm tracking-wider transition-colors ${
              activeTab === "register" 
                ? "bg-[var(--color-bg-dark)] text-white" 
                : "bg-white text-black hover:bg-gray-100"
            }`}
          >
            Đăng ký
          </Link>
        </div>

        {/* Form Content */}
        <div className="flex-1 overflow-y-auto px-8 py-10 custom-scrollbar">
          {children}
        </div>
      </div>

      {/* Right Image Area (Dark Background with Cinema Photo) */}
      <div className="hidden lg:block lg:flex-1 relative">
        <div className="absolute inset-0 bg-[var(--color-bg-dark)]/60 z-10 mix-blend-multiply"></div>
        {/* Placeholder for actual cinema image, you can change the src */}
        <img 
          src="https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?q=80&w=2070&auto=format&fit=crop" 
          alt="Cinema Audience" 
          className="absolute inset-0 w-full h-full object-cover"
        />
        
        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center text-center p-12">
           <Film className="w-24 h-24 text-[var(--color-secondary)] opacity-80 mb-6" />
           <h2 className="text-5xl font-black text-white mb-4 uppercase tracking-widest drop-shadow-lg">HAIBAO CINEMA</h2>
           <p className="text-xl text-gray-300 drop-shadow max-w-lg">
             Trải nghiệm điện ảnh đỉnh cao với hệ thống phòng chiếu hiện đại nhất Việt Nam.
           </p>
        </div>
      </div>
    </div>
  );
}
