"use client";

import { useState, useEffect } from "react";
import { X, Tag } from "lucide-react";
import { apiUrl } from "@/lib/api";

interface PromotionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onApply: (promotionId?: string, voucherCode?: string) => void;
  showtimeId: string;
}

export default function PromotionModal({ isOpen, onClose, onApply, showtimeId }: PromotionModalProps) {
  const [voucherCode, setVoucherCode] = useState("");
  const [promotions, setPromotions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setIsLoading(true);
      
      // Fetch thông tin suất chiếu để lấy giờ chiếu (Dùng cho check điều kiện)
      const fetchShowtime = fetch(apiUrl(`/showtimes/${showtimeId}`)).then(res => res.json());
      const fetchPromos = fetch(apiUrl("/promotions")).then(res => res.json());

      Promise.all([fetchShowtime, fetchPromos])
        .then(([showtimeData, promoData]) => {
          const promosArray = Array.isArray(promoData) ? promoData : (promoData.data || []);
          
          let stDate: Date | null = null;
          if (showtimeData && showtimeData.showtime && showtimeData.showtime.startTime) {
             stDate = new Date(showtimeData.showtime.startTime);
          }

          const mappedPromos = promosArray.map((p: any) => {
             let available = true;
             
             // Nếu không có cấu hình tính toán tiền (bị lỗi data) -> Không cho xài
             if (!p.discountConfig) available = false;

             if (available && p.conditions && stDate) {
                try {
                   const cond = JSON.parse(p.conditions);
                   if (cond.dayOfWeek && stDate.getDay() !== cond.dayOfWeek) available = false;
                   if (cond.timeBefore) {
                      const hours = stDate.getHours();
                      const beforeHour = parseInt(cond.timeBefore.split(':')[0]);
                      const afterHour = cond.timeAfter ? parseInt(cond.timeAfter.split(':')[0]) : 0;
                      if (hours >= beforeHour && hours < afterHour) available = false;
                   }
                } catch(e) {}
             }
             return { ...p, isAvailable: available };
          });
          setPromotions(mappedPromos);
        })
        .catch(console.error)
        .finally(() => setIsLoading(false));
    }
  }, [isOpen, showtimeId]);

  if (!isOpen) return null;

  const handleApplyVoucher = () => {
    if (voucherCode.trim()) {
      onApply(undefined, voucherCode.trim());
      onClose();
    }
  };

  const handleSelectPromotion = (promoId: string) => {
    onApply(promoId, undefined);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-black/80 z-[100] flex items-center justify-center p-4">
      <div className="bg-white text-black rounded-xl w-full max-w-md overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b">
          <h2 className="text-xl font-bold uppercase">Áp dụng ưu đãi</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-200 rounded-full">
            <X size={24} />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-6">
          {/* Nhập mã riêng */}
          <div>
            <div className="flex gap-2">
              <input 
                type="text" 
                placeholder="Nhập mã khuyến mãi của bạn" 
                className="flex-1 border rounded-lg px-4 py-2 outline-none focus:border-yellow-500 uppercase"
                value={voucherCode}
                onChange={e => setVoucherCode(e.target.value.toUpperCase())}
              />
              <button 
                onClick={handleApplyVoucher}
                className="bg-yellow-400 hover:bg-yellow-500 text-black font-bold px-4 py-2 rounded-lg"
              >
                Áp Dụng
              </button>
            </div>
          </div>

          {/* Danh sách Khuyến mãi tự động */}
          <div className="space-y-3">
            {isLoading ? (
              <p className="text-center text-gray-500 py-4">Đang tải khuyến mãi...</p>
            ) : promotions.length === 0 ? (
              <p className="text-center text-gray-500 py-4">Không có khuyến mãi nào phù hợp.</p>
            ) : (
              promotions.map(promo => (
                <div 
                  key={promo.id}
                  onClick={() => promo.isAvailable && handleSelectPromotion(promo.id)}
                  className={`p-4 border rounded-xl flex gap-4 ${promo.isAvailable ? 'bg-gray-50 cursor-pointer hover:border-yellow-500' : 'bg-gray-100 opacity-60 cursor-not-allowed'}`}
                >
                  <div className="bg-yellow-100 text-yellow-600 p-2 rounded-lg h-fit">
                    <Tag size={24} />
                  </div>
                  <div>
                    <h3 className="font-bold text-lg">{promo.name}</h3>
                    {promo.conditions ? (
                      <p className="text-sm text-gray-600 italic">
                        {JSON.parse(promo.conditions).description || "Áp dụng theo thể lệ chương trình"}
                      </p>
                    ) : (
                      <p className="text-sm text-gray-600 italic">Mã khuyến mãi đặc biệt</p>
                    )}
                    {!promo.isAvailable && (
                      <p className="text-xs text-red-500 mt-1 italic">
                        {!promo.discountConfig ? "Mã này chưa được cấu hình giảm giá" : "Không đủ điều kiện áp dụng cho suất chiếu này"}
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
