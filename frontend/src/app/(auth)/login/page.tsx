"use client";

import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { LoginSchema } from "@/lib/schemas";
import { z } from "zod";
import Link from "next/link";
import AuthContainer from "@/components/AuthContainer";
import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { API_BASE_URL, apiUrl } from "@/lib/api";

type LoginFormValues = z.infer<typeof LoginSchema>;

export default function LoginPage() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [errorMsg, setErrorMsg] = useState("");
  const [loading, setLoading] = useState(false);
  
  const returnUrl = searchParams.get("returnUrl") || "/";
  // Mã hóa returnUrl ra Base64 để chống lỗi URL params
  const encodedState = btoa(returnUrl);

  useEffect(() => {
    const error = searchParams.get("error");
    if (error) {
      setErrorMsg(error);
    }
  }, [searchParams]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(LoginSchema),
  });

  const onSubmit = async (data: LoginFormValues) => {
    setLoading(true);
    setErrorMsg("");
    try {
      const res = await fetch(apiUrl("/auth/login"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      const result = await res.json();
      
      if (!res.ok) {
        setErrorMsg(result.message || "Đăng nhập thất bại");
      } else {
        // Lưu access token
        localStorage.setItem("accessToken", result.accessToken);
        // Refresh token đã được backend lưu vào HttpOnly Cookie
        const roles = result.user?.roles || [];
        const isStaff = roles.includes("Staff") || roles.includes("Manager") || roles.includes("SuperAdmin");
        router.push(returnUrl === "/" && isStaff ? "/staff" : returnUrl);
      }
    } catch (e) {
      setErrorMsg("Lỗi kết nối máy chủ");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthContainer activeTab="login">
      {errorMsg && (
        <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-6">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        <div>
          <label className="block text-gray-700 text-sm font-bold mb-2">
            Email hoặc Tên đăng nhập *
          </label>
          <input
            {...register("email")}
            type="text"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] focus:border-transparent text-black"
            placeholder="Nhập email"
          />
          {errors.email && <p className="text-red-500 text-xs italic mt-1">{errors.email.message}</p>}
        </div>

        <div>
          <label className="block text-gray-700 text-sm font-bold mb-2">
            Mật khẩu *
          </label>
          <input
            {...register("password")}
            type="password"
            className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] focus:border-transparent text-black"
            placeholder="Nhập mật khẩu"
          />
          {errors.password && <p className="text-red-500 text-xs italic mt-1">{errors.password.message}</p>}
        </div>

        <div className="flex justify-end">
          <Link href="/forgot-password" className="text-sm text-blue-600 hover:underline">Quên mật khẩu?</Link>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full bg-[var(--color-secondary)] hover:bg-yellow-500 text-black font-bold py-3 px-4 rounded-md uppercase tracking-wider transition-colors disabled:opacity-50"
        >
          {loading ? "Đang xử lý..." : "ĐĂNG NHẬP"}
        </button>
      </form>

      <div className="mt-8">
        <div className="relative">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-gray-300"></div>
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="px-2 bg-white text-gray-500">Hoặc đăng nhập bằng</span>
          </div>
        </div>

        <div className="mt-6">
          <a
            href={`${API_BASE_URL}/auth/google?state=${encodedState}`}
            className="w-full flex items-center justify-center gap-3 bg-white border border-gray-300 text-gray-700 font-medium py-2.5 px-4 rounded-md hover:bg-gray-50 transition-colors shadow-sm"
          >
            <img src="https://www.svgrepo.com/show/475656/google-color.svg" alt="Google" className="w-5 h-5" />
            Tiếp tục với Google
          </a>
        </div>
      </div>
    </AuthContainer>
  );
}
