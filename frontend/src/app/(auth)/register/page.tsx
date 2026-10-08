"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { RegisterSchema } from "@/lib/schemas";
import { z } from "zod";
import AuthContainer from "@/components/AuthContainer";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiUrl } from "@/lib/api";

type RegisterFormValues = z.infer<typeof RegisterSchema>;

export default function RegisterPage() {
  const router = useRouter();
  const [errorMsg, setErrorMsg] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(RegisterSchema),
  });

  const onSubmit = async (data: RegisterFormValues) => {
    setLoading(true);
    setErrorMsg("");
    setSuccessMsg("");
    try {
      const payload = {
        fullName: data.fullName,
        email: data.email,
        password: data.password,
        phoneNumber: data.phoneNumber,
        username: data.username,
        dateOfBirth: new Date(data.dateOfBirth).toISOString(),
        identityCard: data.identityCard,
      };

      const res = await fetch(apiUrl("/auth/register"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const result = await res.json();
      
      if (!res.ok) {
        setErrorMsg(result.message || "Đăng ký thất bại");
      } else {
        setSuccessMsg("Đăng ký thành công! Vui lòng đăng nhập.");
        setTimeout(() => {
          router.push("/login");
        }, 2000);
      }
    } catch (e) {
      setErrorMsg("Lỗi kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContainer activeTab="register">
      {errorMsg && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-6">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="bg-green-100 border border-green-400 text-green-700 px-4 py-3 rounded relative mb-6">
          {successMsg}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        
        <div>
          <label className="block text-gray-700 text-sm font-bold mb-1">Họ và tên *</label>
          <input
            {...register("fullName")}
            type="text"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] text-black"
          />
          {errors.fullName && <p className="text-red-500 text-xs italic mt-1">{errors.fullName.message}</p>}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-gray-700 text-sm font-bold mb-1">Ngày sinh *</label>
            <input
              {...register("dateOfBirth")}
              type="date"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] text-black"
            />
            {errors.dateOfBirth && <p className="text-red-500 text-xs italic mt-1">{errors.dateOfBirth.message}</p>}
          </div>

          <div>
            <label className="block text-gray-700 text-sm font-bold mb-1">Số điện thoại *</label>
            <input
              {...register("phoneNumber")}
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] text-black"
            />
            {errors.phoneNumber && <p className="text-red-500 text-xs italic mt-1">{errors.phoneNumber.message}</p>}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-gray-700 text-sm font-bold mb-1">Tên đăng nhập *</label>
            <input
              {...register("username")}
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] text-black"
            />
            {errors.username && <p className="text-red-500 text-xs italic mt-1">{errors.username.message}</p>}
          </div>

          <div>
            <label className="block text-gray-700 text-sm font-bold mb-1">CCCD/CMND *</label>
            <input
              {...register("identityCard")}
              type="text"
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] text-black"
            />
            {errors.identityCard && <p className="text-red-500 text-xs italic mt-1">{errors.identityCard.message}</p>}
          </div>
        </div>

        <div>
          <label className="block text-gray-700 text-sm font-bold mb-1">Email *</label>
          <input
            {...register("email")}
            type="email"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] text-black"
          />
          {errors.email && <p className="text-red-500 text-xs italic mt-1">{errors.email.message}</p>}
        </div>

        <div>
          <label className="block text-gray-700 text-sm font-bold mb-1">Mật khẩu *</label>
          <input
            {...register("password")}
            type="password"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] text-black"
          />
          {errors.password && <p className="text-red-500 text-xs italic mt-1">{errors.password.message}</p>}
        </div>

        <div>
          <label className="block text-gray-700 text-sm font-bold mb-1">Xác thực mật khẩu *</label>
          <input
            {...register("confirmPassword")}
            type="password"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] text-black"
          />
          {errors.confirmPassword && <p className="text-red-500 text-xs italic mt-1">{errors.confirmPassword.message}</p>}
        </div>

        <div className="pt-2">
          <label className="flex items-start">
            <input
              {...register("agreeTerms")}
              type="checkbox"
              className="mt-1 mr-2"
            />
            <span className="text-sm text-gray-600">
              Khách hàng đã đồng ý các điều khoản, điều kiện của thành viên HAIBAO CINEMA
            </span>
          </label>
          {errors.agreeTerms && <p className="text-red-500 text-xs italic mt-1">{errors.agreeTerms.message}</p>}
        </div>

        <div className="pt-4">
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-[var(--color-secondary)] hover:bg-yellow-500 text-black font-bold py-3 px-4 rounded-md uppercase tracking-wider transition-colors disabled:opacity-50"
          >
            {loading ? "Đang xử lý..." : "ĐĂNG KÝ"}
          </button>
        </div>
      </form>
    </AuthContainer>
  );
}
