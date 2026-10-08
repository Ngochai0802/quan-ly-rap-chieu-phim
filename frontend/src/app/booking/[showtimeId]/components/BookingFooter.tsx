import { useState, useEffect } from 'react';
import { Timer, ArrowRight, X, Tag, CheckCircle2, AlertCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import PromotionModal from './PromotionModal';
import { apiUrl } from '@/lib/api';

interface BookingFooterProps {
  showtimeId: string;
  selectedSeats: any[];
  selectedCombos: any[];
  totalPrice: number;
  onRefreshSeats: () => void;
}

export default function BookingFooter({ showtimeId, selectedSeats, selectedCombos, totalPrice, onRefreshSeats }: BookingFooterProps) {
  const router = useRouter();
  
  const [timeLeft, setTimeLeft] = useState(300);
  const [isHolding, setIsHolding] = useState(false);
  const [showGuestModal, setShowGuestModal] = useState(false);
  const [guestEmail, setGuestEmail] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  
  const [showPromoModal, setShowPromoModal] = useState(false);
  const [appliedPromoName, setAppliedPromoName] = useState('');
  const [finalPrice, setFinalPrice] = useState(totalPrice);
  const [discountValue, setDiscountValue] = useState(0);
  const [selectedPromoId, setSelectedPromoId] = useState<string | undefined>();
  const [selectedVoucherCode, setSelectedVoucherCode] = useState<string | undefined>();

  // Custom Toast Notification
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);
  const showToast = (message: string, type: 'success' | 'error' = 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    setFinalPrice(totalPrice);
    setDiscountValue(0);
    setAppliedPromoName('');
    setSelectedPromoId(undefined);
    setSelectedVoucherCode(undefined);
  }, [totalPrice]);

  useEffect(() => {
    if (selectedSeats.length === 0) {
      setTimeLeft(300);
      return;
    }

    if (timeLeft <= 0) {
      showToast("Đã hết thời gian giữ ghế. Vui lòng chọn lại!", "error");
      setTimeout(() => window.location.reload(), 1500);
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft(prev => prev - 1);
    }, 1000);

    return () => clearInterval(timer);
  }, [timeLeft, selectedSeats]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  const processHoldSeats = async (email?: string, phone?: string) => {
    setIsHolding(true);
    
    try {
      const token = localStorage.getItem("accessToken");
      const seatIds = selectedSeats.map(s => s.seat.id);
      const comboItems = selectedCombos.map(combo => ({
        concessionId: combo.id,
        quantity: combo.quantity,
      }));

      const headers: Record<string, string> = {
        "Content-Type": "application/json"
      };

      if (token) {
        headers["Authorization"] = `Bearer ${token}`;
      }

      const res = await fetch(apiUrl(`/booking/showtimes/${showtimeId}/hold-seats`), {
        method: "POST",
        headers: headers,
        body: JSON.stringify({ 
          seatIds, 
          totalPrice,
          comboItems,
          guestEmail: email,
          guestPhone: phone,
          promotionId: selectedPromoId,
          voucherCode: selectedVoucherCode
        })
      });

      const result = await res.json();

      if (res.status === 401 || res.status === 403) {
        localStorage.removeItem("accessToken");
        showToast("Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại!", "error");
        setTimeout(() => router.push(`/login`), 1500);
        return;
      }

      if (res.status === 409) {
        showToast("Ghế bạn chọn đã có người nhanh tay xí mất! Vui lòng chọn ghế khác.", "error");
        setShowGuestModal(false);
        onRefreshSeats();
        return;
      }

      if (!res.ok) {
        throw new Error(result.message || "Có lỗi xảy ra khi giữ ghế");
      }

      // Thành công, đẩy sang trang checkout với orderId thật từ DB
      router.push(`/checkout?orderId=${result.orderId}`);
    } catch (error: any) {
      console.error(error);
      showToast(error.message || "Có lỗi xảy ra. Vui lòng thử lại.", "error");
    } finally {
      setIsHolding(false);
    }
  };

  const handleCheckoutClick = () => {
    if (selectedSeats.length === 0) {
      showToast("Vui lòng chọn ít nhất 1 ghế!", "error");
      return;
    }

    const token = localStorage.getItem("accessToken");
    if (token) {
      // Đã đăng nhập -> Khóa ghế ngay
      processHoldSeats();
    } else {
      // Khách vãng lai -> Mở Modal nhập thông tin
      setShowGuestModal(true);
    }
  };

  const handleGuestSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(guestEmail)) {
      showToast("Email không hợp lệ!", "error");
      return;
    }
    if (!guestPhone || guestPhone.length < 9) {
      showToast("Số điện thoại không hợp lệ!", "error");
      return;
    }
    processHoldSeats(guestEmail, guestPhone);
  };

  const handleApplyPromotion = async (promoId?: string, voucherCode?: string) => {
    try {
      const res = await fetch(apiUrl(`/booking/calculate-discount`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ 
          showtimeId, 
          seatIds: selectedSeats.map(s => s.seat.id),
          promotionId: promoId, 
          voucherCode 
        })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Lỗi áp dụng mã");
      
      setFinalPrice(Math.max(0, totalPrice - data.discountValue));
      setDiscountValue(data.discountValue);
      setAppliedPromoName(data.promotionName || (voucherCode ? `Mã: ${voucherCode}` : ''));
      setSelectedPromoId(promoId);
      setSelectedVoucherCode(voucherCode);
      showToast("Áp dụng mã giảm giá thành công!", "success");
    } catch (err: any) {
      showToast(err.message || "Không thể áp dụng mã này", "error");
    }
  };

  return (
    <>
      {/* Custom Toast Notification */}
      {toast && (
        <div className={`fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-2xl border transition-all animate-in fade-in slide-in-from-top-4 duration-300 ${
          toast.type === 'success' 
            ? 'bg-gray-900/95 border-yellow-500 text-yellow-400 backdrop-blur-md' 
            : 'bg-gray-900/95 border-red-500/80 text-red-400 backdrop-blur-md'
        }`}>
          {toast.type === 'success' ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
          <span className="font-semibold text-sm">{toast.message}</span>
        </div>
      )}
      <div className="fixed bottom-0 left-0 right-0 bg-gray-900 border-t border-gray-800 p-4 z-40 shadow-[0_-10px_40px_rgba(0,0,0,0.5)]">
        <div className="container mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          
          {/* Left: Info */}
          <div className="flex items-center gap-6 w-full md:w-auto">
            <div className="flex items-center gap-2 bg-gray-800 px-4 py-2 rounded-lg text-yellow-400 font-mono font-bold">
              <Timer size={20} />
              {formatTime(timeLeft)}
            </div>
            
            <div className="flex-1">
              <p className="text-gray-400 text-sm mb-1">Ghế đang chọn</p>
              <p className="font-bold text-white text-lg">
                {selectedSeats.length > 0 
                  ? selectedSeats.map(s => `${s.seat.row}${s.seat.number}`).join(', ') 
                  : 'Chưa chọn ghế'}
              </p>
            </div>
          </div>

          {/* Right: Payment */}
          <div className="flex flex-col items-end gap-3 w-full md:w-auto mt-4 md:mt-0">
            {/* Thanh mã giảm giá */}
            <div 
              onClick={() => setShowPromoModal(true)}
              className="w-full flex items-center justify-between gap-4 border border-gray-700 bg-gray-800 hover:bg-gray-700 px-4 py-2 rounded-lg cursor-pointer transition-colors"
            >
              <div className="flex items-center gap-2 text-sm text-yellow-400 font-bold">
                <Tag size={16} />
                {appliedPromoName ? appliedPromoName : "Chọn hoặc nhập mã giảm giá"}
              </div>
              <ArrowRight size={16} className="text-gray-400" />
            </div>

            <div className="flex items-center gap-6 w-full justify-between md:justify-end">
              <div className="text-right flex flex-col">
                <span className="text-gray-400 text-sm">Tạm tính</span>
                <div className="flex items-center gap-2 justify-end">
                  {discountValue > 0 && (
                    <span className="text-gray-500 line-through text-sm">
                      {totalPrice.toLocaleString("vi-VN")}đ
                    </span>
                  )}
                  <span className="text-2xl font-black text-white">
                    {finalPrice.toLocaleString("vi-VN")}đ
                  </span>
                </div>
              </div>
              <button 
                onClick={handleCheckoutClick}
                disabled={isHolding || selectedSeats.length === 0}
                className={`flex items-center gap-2 px-8 py-3 rounded-lg font-bold text-lg uppercase transition-colors
                  ${selectedSeats.length === 0 
                    ? 'bg-gray-700 text-gray-500 cursor-not-allowed' 
                    : 'bg-[var(--color-secondary)] text-black hover:bg-yellow-500'
                  }`}
              >
                {isHolding ? 'Đang xử lý...' : 'Thanh toán'}
                <ArrowRight size={20} />
              </button>
            </div>
          </div>
        </div>
      </div>

      <PromotionModal 
        isOpen={showPromoModal} 
        onClose={() => setShowPromoModal(false)} 
        onApply={handleApplyPromotion} 
        showtimeId={showtimeId} 
      />

      {/* Guest Modal */}
      {showGuestModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="bg-gray-900 border border-gray-800 rounded-xl max-w-md w-full overflow-hidden shadow-2xl relative">
            <button 
              onClick={() => setShowGuestModal(false)}
              className="absolute top-4 right-4 text-gray-400 hover:text-white transition-colors"
            >
              <X size={24} />
            </button>
            
            <div className="p-6 border-b border-gray-800">
              <h3 className="text-xl font-bold text-white">Mua Vé Vãng Lai</h3>
              <p className="text-gray-400 text-sm mt-1">Vui lòng nhập thông tin để chúng tôi gửi vé điện tử (QR Code) cho bạn.</p>
            </div>

            <form onSubmit={handleGuestSubmit} className="p-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Email nhận vé *</label>
                <input 
                  type="email" 
                  required
                  value={guestEmail}
                  onChange={(e) => setGuestEmail(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-yellow-500 transition-colors"
                  placeholder="example@gmail.com"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">Số điện thoại *</label>
                <input 
                  type="tel" 
                  required
                  value={guestPhone}
                  onChange={(e) => setGuestPhone(e.target.value)}
                  className="w-full bg-gray-800 border border-gray-700 rounded-lg px-4 py-2.5 text-white focus:outline-none focus:border-yellow-500 transition-colors"
                  placeholder="0912345678"
                />
              </div>

              <div className="pt-4 flex items-center gap-3">
                <button 
                  type="button"
                  onClick={() => router.push('/login')}
                  className="flex-1 px-4 py-2.5 rounded-lg font-bold text-sm bg-gray-800 text-white hover:bg-gray-700 transition-colors"
                >
                  Đăng nhập ngay
                </button>
                <button 
                  type="submit"
                  disabled={isHolding}
                  className="flex-1 px-4 py-2.5 rounded-lg font-bold text-sm bg-yellow-500 text-gray-900 hover:bg-yellow-400 transition-colors disabled:opacity-50"
                >
                  {isHolding ? 'Đang khóa ghế...' : 'Tiếp tục mua vé'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
