"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ForgotPasswordSchema } from "@/lib/schemas";
import { z } from "zod";
import AuthContainer from "@/components/AuthContainer";
import { useState } from "react";
import Link from "next/link";
import { apiUrl } from "@/lib/api";

type ForgotPasswordFormValues = z.infer<typeof ForgotPasswordSchema>;

export default function ForgotPasswordPage() {
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(ForgotPasswordSchema),
  });

  const onSubmit = async (data: ForgotPasswordFormValues) => {
    setLoading(true);
    setStatusMsg("");
    try {
      const res = await fetch(apiUrl("/auth/forgot-password"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      const result = await res.json();
      
      // Chống User Enumeration: Dù email đúng hay sai cũng hiện 1 câu
      setStatusMsg(result.message || "Nếu email tồn tại trên hệ thống, một đường link khôi phục đã được gửi đi.");
    } catch (e) {
      setStatusMsg("Lỗi kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContainer activeTab="login">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-800 mb-2">Quên mật khẩu</h2>
        <p className="text-gray-600 text-sm">
          Nhập email bạn đã đăng ký. Chúng tôi sẽ gửi một liên kết để bạn khôi phục mật khẩu.
        </p>
      </div>

      {statusMsg && (
        <div className="bg-blue-50 border border-blue-400 text-blue-700 px-4 py-3 rounded relative mb-6">
          {statusMsg}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div>
          <label className="block text-gray-700 text-sm font-bold mb-2">
            Email *
          </label>
          <input
            {...register("email")}
            type="text"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] focus:border-transparent text-black"
            placeholder="Nhập email"
          />
          {errors.email && <p className="text-red-500 text-xs italic mt-1">{errors.email.message}</p>}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[var(--color-secondary)] hover:bg-yellow-500 text-black font-bold py-3 px-4 rounded-md uppercase tracking-wider transition-colors disabled:opacity-50"
        >
          {loading ? "Đang xử lý..." : "GỬI LIÊN KẾT"}
        </button>

        <div className="text-center mt-4">
          <Link href="/login" className="text-sm text-blue-600 hover:underline">
            Quay lại đăng nhập
          </Link>
        </div>
      </form>
    </AuthContainer>
  );
}
