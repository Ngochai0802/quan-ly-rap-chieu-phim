"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { UpdateProfileSchema } from "@/lib/schemas";
import { z } from "zod";
import { apiUrl } from "@/lib/api";

type UpdateProfileFormValues = z.infer<typeof UpdateProfileSchema>;

export default function ProfilePage() {
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [statusMsg, setStatusMsg] = useState({ type: "", text: "" });
  const [email, setEmail] = useState("");

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<UpdateProfileFormValues>({
    resolver: zodResolver(UpdateProfileSchema),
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
          setEmail(data.email);
          reset({
            fullName: data.fullName || "",
            phoneNumber: data.phoneNumber || "",
            dateOfBirth: data.dateOfBirth ? data.dateOfBirth.split('T')[0] : "",
          });
        }
      } catch (error) {
        console.error("Failed to fetch profile", error);
      } finally {
        setLoading(false);
      }
    };

    fetchProfile();
  }, [reset]);

  const onSubmit = async (data: UpdateProfileFormValues) => {
    setSubmitting(true);
    setStatusMsg({ type: "", text: "" });
    const token = localStorage.getItem("accessToken");

    try {
      const res = await fetch(apiUrl("/users/me"), {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          fullName: data.fullName,
          phoneNumber: data.phoneNumber,
          // Đảm bảo datetime hợp lệ cho CSDL
          dateOfBirth: new Date(data.dateOfBirth).toISOString(),
        }),
      });

      if (res.ok) {
        setStatusMsg({ type: "success", text: "Cập nhật thông tin thành công!" });
        // Cập nhật lại UI Sidebar có thể dùng context hoặc reload nhẹ, tạm thời báo thành công
      } else {
        setStatusMsg({ type: "error", text: "Cập nhật thất bại, vui lòng thử lại." });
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

  return (
    <div>
      <h2 className="text-2xl font-bold text-white mb-6 uppercase tracking-wider">Thông tin cá nhân</h2>
      
      {statusMsg.text && (
        <div className={`px-4 py-3 rounded relative mb-6 ${statusMsg.type === 'success' ? 'bg-green-900/50 border border-green-500 text-green-400' : 'bg-red-900/50 border border-red-500 text-red-400'}`}>
          {statusMsg.text}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <label className="block text-gray-400 text-sm font-bold mb-2">Họ và tên *</label>
            <input
              {...register("fullName")}
              type="text"
              className="w-full px-4 py-3 bg-[#0b1021] border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] focus:border-transparent text-white"
            />
            {errors.fullName && <p className="text-red-500 text-xs mt-1">{errors.fullName.message}</p>}
          </div>

          <div>
            <label className="block text-gray-400 text-sm font-bold mb-2">Ngày sinh *</label>
            <input
              {...register("dateOfBirth")}
              type="date"
              className="w-full px-4 py-3 bg-[#0b1021] border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] focus:border-transparent text-white [color-scheme:dark]"
            />
            {errors.dateOfBirth && <p className="text-red-500 text-xs mt-1">{errors.dateOfBirth.message}</p>}
          </div>

          <div>
            <label className="block text-gray-400 text-sm font-bold mb-2">Số điện thoại *</label>
            <input
              {...register("phoneNumber")}
              type="text"
              className="w-full px-4 py-3 bg-[#0b1021] border border-gray-700 rounded-lg focus:outline-none focus:ring-2 focus:ring-[var(--color-secondary)] focus:border-transparent text-white"
            />
            {errors.phoneNumber && <p className="text-red-500 text-xs mt-1">{errors.phoneNumber.message}</p>}
          </div>

          <div>
            <label className="block text-gray-400 text-sm font-bold mb-2">Email (Không thể thay đổi)</label>
            <input
              type="text"
              value={email}
              disabled
              className="w-full px-4 py-3 bg-gray-800 border border-gray-700 rounded-lg text-gray-500 cursor-not-allowed"
            />
          </div>
        </div>

        <div>
          <button
            type="submit"
            disabled={submitting}
            className="bg-[var(--color-secondary)] hover:bg-yellow-500 text-black font-bold py-3 px-8 rounded-lg uppercase tracking-wider transition-colors disabled:opacity-50"
          >
            {submitting ? "Đang xử lý..." : "LƯU THÔNG TIN"}
          </button>
        </div>
      </form>
    </div>
  );
}
