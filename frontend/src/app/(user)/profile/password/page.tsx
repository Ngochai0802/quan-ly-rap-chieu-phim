"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ChangePasswordSchema } from "@/lib/schemas";
import { z } from "zod";
import { ShieldCheck } from "lucide-react";
import { apiUrl } from "@/lib/api";

type ChangePasswordFormValues = z.infer<typeof ChangePasswordSchema>;

export default function PasswordPage() {
  const [loading, setLoading] = useState(true);
  const [isGoogleAuth, setIsGoogleAuth] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: "", text: "" });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<ChangePasswordFormValues>({
    resolver: zodResolver(ChangePasswordSchema),
  });

  useEffect(() => {
    const fetchProfile = async () => {
      const token = localStorage.getItem("accessToken");
      if (!token) return;

      try {
        const res = await fetch(apiUrl("/users/me"), {
          headers: { Authorization: `Bearer ${token}` },
        });
        
        if (res.ok) {
          const data = await res.json();
          // Kiểm tra xem User này có phải đăng nhập bằng Google không (Google Auth User không có mật khẩu)
          if (data.googleId && !data.passwordHash && data.email) {
             // API đã xóa passwordHash khi trả về, ta có thể kiểm tra username dạng gg_ hoặc googleId nếu có
             // Tạm thời nếu user.fullName có từ API thì ta coi như OK, Backend đã chặn đổi mật khẩu.
             // Tuy nhiên, tốt nhất API trả về cờ isGoogleAuth. Ở đây mình gọi API để check
          }
          // Do backend xóa passwordHash, ta dựa vào việc nếu username bắt đầu bằng gg_ 
          // (theo design ở auth.service.ts)
          if (data.username && data.username.startsWith("gg_")) {
            setIsGoogleAuth(true);
          }
        }
      } catch (error) {
        console.error("Failed to fetch profile", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, []);

  const onSubmit = async (data: ChangePasswordFormValues) => {
    setSubmitting(true);
    setStatusMsg({ type: "", text: "" });
    const token = localStorage.getItem("accessToken");

    try {
      const res = await fetch(apiUrl("/users/me/password"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          oldPassword: data.oldPassword,
          newPassword: data.newPassword,
        }),
      });

      const result = await res.json();

      if (res.ok) {
        setStatusMsg({ type: "success", text: "Đổi mật khẩu thành công!" });
        reset();
      } else {
        setStatusMsg({ type: "error", text: result.message || "Cập nhật thất bại." });
      }
    } catch (e) {
      setStatusMsg({ type: "error", text: "Lỗi kết nối máy chủ." });
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <div className="text-gray-400 animate-pulse">Đang tải thông tin...</div>;
  }

  // Vá lỗi Empty State cho Google Auth Users
  if (isGoogleAuth) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center py-10">
        <div className="w-20 h-20 bg-blue-900/30 rounded-full flex items-center justify-center mb-6">
          <ShieldCheck className="w-10 h-10 text-blue-400" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2 uppercase tracking-wider">Bảo mật tài khoản</h2>
        <p className="text-gray-400 max-w-md">
          Tài khoản của bạn được đăng nhập an toàn thông qua <span className="text-white font-bold">Google</span>. 
          Không cần thiết lập mật khẩu trực tiếp tại rạp.
        </p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-white mb-6 uppercase tracking-wider">Đổi mật khẩu</h2>
      
      {statusMsg.text && (
        <div className={`px-4 py-3 rounded relative mb-6 ${statusMsg.type === 'success' ? 'bg-green-900/50 border border-green-500 text-green-400' : 'bg-red-900/50 border border-red-500 text-red-400'}`}>
          {statusMsg.text}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6 max-w-lg">
        <div>
          <label className="block text-gray-400 text-sm font-bold mb-2">Mật khẩu cũ *</label>
          <input
            {...register("oldPassword")}
            type="password"
            className="w-full px-4 py-3 bg-[#0b1021] border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] focus:border-transparent text-white"
            placeholder="Nhập mật khẩu hiện tại"
          />
          {errors.oldPassword && <p className="text-red-500 text-xs mt-1">{errors.oldPassword.message}</p>}
        </div>

        <div>
          <label className="block text-gray-400 text-sm font-bold mb-2">Mật khẩu mới *</label>
          <input
            {...register("newPassword")}
            type="password"
            className="w-full px-4 py-3 bg-[#0b1021] border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] focus:border-transparent text-white"
            placeholder="Nhập mật khẩu mới"
          />
          {errors.newPassword && <p className="text-red-500 text-xs mt-1">{errors.newPassword.message}</p>}
        </div>

        <div>
          <label className="block text-gray-400 text-sm font-bold mb-2">Xác nhận mật khẩu mới *</label>
          <input
            {...register("confirmPassword")}
            type="password"
            className="w-full px-4 py-3 bg-[#0b1021] border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] focus:border-transparent text-white"
            placeholder="Nhập lại mật khẩu mới"
          />
          {errors.confirmPassword && <p className="text-red-500 text-xs mt-1">{errors.confirmPassword.message}</p>}
        </div>

        <div>
          <button
            type="submit"
            disabled={submitting}
            className="bg-[var(--color-secondary)] hover:bg-yellow-500 text-black font-bold py-3 px-8 rounded-lg uppercase tracking-wider transition-colors disabled:opacity-50"
          >
            {submitting ? "Đang xử lý..." : "CẬP NHẬT MẬT KHẨU"}
          </button>
        </div>
      </form>
    </div>
  );
}
