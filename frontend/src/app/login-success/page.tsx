"use client";

import { useEffect, useState, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Film } from "lucide-react";
import { apiUrl } from "@/lib/api";

export default function LoginSuccessPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const code = searchParams.get("code");
  const encodedReturnUrl = searchParams.get("returnUrl");
  
  const [status, setStatus] = useState("Đang xác thực bảo mật...");

  useEffect(() => {
    if (!code) {
      setStatus("Không tìm thấy mã xác thực. Vui lòng thử lại.");
      setTimeout(() => router.push("/login"), 3000);
      return;
    }

    const exchangeCode = async () => {
      try {
        const res = await fetch(apiUrl("/auth/exchange-code"), {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ code }),
        });

        const data = await res.json();

        if (res.ok && data.accessToken) {
          setStatus("Xác thực thành công! Đang chuyển hướng...");
          localStorage.setItem("accessToken", data.accessToken);
          
          let destination = "/";
          if (encodedReturnUrl) {
            try {
              const decoded = atob(encodedReturnUrl);
              if (decoded && decoded !== 'undefined' && decoded !== 'null' && decoded.startsWith('/')) {
                destination = decoded;
              }
            } catch (error) {
              console.error("Lỗi giải mã returnUrl", error);
            }
          }
          
          setTimeout(() => {
            router.push(destination);
          }, 1000);
        } else {
          setStatus(data.message || "Xác thực thất bại. Vui lòng đăng nhập lại.");
          setTimeout(() => router.push("/login"), 3000);
        }
      } catch (e) {
        setStatus("Lỗi kết nối máy chủ. Vui lòng thử lại sau.");
        setTimeout(() => router.push("/login"), 3000);
      }
    };

    exchangeCode();
  }, [code, router]);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-[var(--color-bg-dark)] mt-[-80px] pt-20">
      <div className="bg-[var(--color-card-bg)] p-10 rounded-2xl border border-[var(--color-border)] shadow-2xl flex flex-col items-center text-center max-w-md w-full">
        <Film className="w-16 h-16 text-[var(--color-secondary)] mb-6 animate-pulse" />
        <h2 className="text-2xl font-bold text-white mb-2">HỆ THỐNG AN NINH</h2>
        <p className="text-gray-300">{status}</p>
        
        <div className="mt-8 flex gap-2">
          <div className="w-3 h-3 bg-[var(--color-secondary)] rounded-full animate-bounce" style={{ animationDelay: "0ms" }}></div>
          <div className="w-3 h-3 bg-[var(--color-secondary)] rounded-full animate-bounce" style={{ animationDelay: "150ms" }}></div>
          <div className="w-3 h-3 bg-[var(--color-secondary)] rounded-full animate-bounce" style={{ animationDelay: "300ms" }}></div>
        </div>
      </div>
    </div>
  );
}
