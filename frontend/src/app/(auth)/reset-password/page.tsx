"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ResetPasswordSchema } from "@/lib/schemas";
import { z } from "zod";
import AuthContainer from "@/components/AuthContainer";
import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { apiUrl } from "@/lib/api";

type ResetPasswordFormValues = z.infer<typeof ResetPasswordSchema>;

export default function ResetPasswordPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");

  const [statusMsg, setStatusMsg] = useState("");
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(ResetPasswordSchema),
  });

  const onSubmit = async (data: ResetPasswordFormValues) => {
    if (!token) {
      setErrorMsg("Không tìm thấy mã khôi phục. Vui lòng kiểm tra lại đường link từ email.");
      return;
    }

    setLoading(true);
    setErrorMsg("");
    setStatusMsg("");

    try {
      const res = await fetch(apiUrl("/auth/reset-password"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          token,
          newPassword: data.password,
        }),
      });

      const result = await res.json();
      
      if (!res.ok) {
        setErrorMsg(result.message || "Không thể đặt lại mật khẩu. Link có thể đã hết hạn.");
      } else {
        setStatusMsg("Đổi mật khẩu thành công! Bạn sẽ được chuyển hướng về trang đăng nhập...");
        setTimeout(() => {
          window.location.href = "/login";
        }, 3000);
      }
    } catch (e) {
      setErrorMsg("Lỗi kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  };

  if (!token) {
    return (
      <AuthContainer activeTab="login">
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative">
          Không tìm thấy mã khôi phục hợp lệ trên đường link. Vui lòng thử lại.
        </div>
      </AuthContainer>
    );
  }

  return (
    <AuthContainer activeTab="login">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Đặt lại mật khẩu</h2>
        <p className="text-gray-600 text-sm">
          Vui lòng nhập mật khẩu mới của bạn.
        </p>
      </div>

      {errorMsg && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-6">
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative mb-6">
          {statusMsg}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div>
          <label className="block text-gray-700 text-sm font-bold mb-2">
            Mật khẩu mới *
          </label>
          <input
            {...register("password")}
            type="password"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] focus:border-transparent text-black"
            placeholder="Nhập mật khẩu mới"
          />
          {errors.password && <p className="text-red-500 text-xs italic mt-1">{errors.password.message}</p>}
        </div>

        <div>
          <label className="block text-gray-700 text-sm font-bold mb-2">
            Xác nhận mật khẩu mới *
          </label>
          <input
            {...register("confirmPassword")}
            type="password"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] focus:border-transparent text-black"
            placeholder="Nhập lại mật khẩu mới"
          />
          {errors.confirmPassword && <p className="text-red-500 text-xs italic mt-1">{errors.confirmPassword.message}</p>}
        </div>

        <button
          type="submit"
          disabled={loading || !!statusMsg}
          className="w-full bg-[var(--color-secondary)] hover:bg-yellow-500 text-black font-bold py-3 px-4 rounded-md uppercase tracking-wider transition-colors disabled:opacity-50"
        >
          {loading ? "Đang xử lý..." : "ĐỔI MẬT KHẨU"}
        </button>
      </form>
    </AuthContainer>
  );
}
