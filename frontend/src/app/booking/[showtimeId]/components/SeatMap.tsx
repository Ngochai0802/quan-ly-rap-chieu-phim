import { useState, useEffect } from 'react';
import { Armchair, Monitor } from 'lucide-react';
import dayjs from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import { apiUrl } from '@/lib/api';

dayjs.extend(utc);
dayjs.extend(timezone);

interface SeatMapProps {
  showtimeId: string;
  basePrice: number;
  priceSettings: any[];
  startTime: string;
  selectedSeats: any[];
  setSelectedSeats: (seats: any[]) => void;
  refreshKey: number;
}

export default function SeatMap({ showtimeId, basePrice, priceSettings, startTime, selectedSeats, setSelectedSeats, refreshKey }: SeatMapProps) {
  const [seats, setSeats] = useState<Record<string, any[]>>({});
  const [loading, setLoading] = useState(true);
  const [seatToast, setSeatToast] = useState<string | null>(null);

  // Tính phụ thu Day & Time 1 lần duy nhất cho suất chiếu
  const calculateSurcharges = () => {
    const showtimeStart = dayjs(startTime).tz('Asia/Ho_Chi_Minh');
    const dayOfWeek = showtimeStart.day();
    const hour = showtimeStart.hour();

    const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
    const dayType = isWeekend ? 'Weekend' : 'Weekday';
    
    const isPeakTime = hour >= 18 && hour <= 22;
    const timeType = isPeakTime ? 'Peak' : 'Standard';

    const getSurcharge = (type: string, value: string) => {
      const setting = priceSettings.find(p => p[type] === value);
      return setting ? Number(setting.additionalPrice) : 0;
    };

    return getSurcharge('dayType', dayType) + getSurcharge('timeType', timeType);
  };

  const timeAndDaySurcharge = calculateSurcharges();

  useEffect(() => {
    const fetchSeats = async () => {
      try {
        const res = await fetch(apiUrl(`/showtimes/${showtimeId}/seats`));
        const data = await res.json();
        
        // Nhóm ghế theo Hàng (Row)
        const grouped = data.reduce((acc: any, item: any) => {
          const row = item.seat.row;
          if (!acc[row]) acc[row] = [];
          
          // Tính giá cuối cùng cho từng ghế dựa trên loại ghế
          let seatSurcharge = 0;
          const seatTypeSetting = priceSettings.find(p => p.seatType === item.seat.type);
          if (seatTypeSetting) seatSurcharge = Number(seatTypeSetting.additionalPrice);
          
          const finalPrice = basePrice + timeAndDaySurcharge + seatSurcharge;

          acc[row].push({
            ...item,
            finalPrice
          });
          return acc;
        }, {});

        setSeats(grouped);
      } catch (error) {
        console.error('Lỗi khi tải ghế:', error);
      } finally {
        setLoading(false);
      }
    };

    fetchSeats();
  }, [showtimeId, timeAndDaySurcharge, basePrice, refreshKey]);

  const toggleSeat = (seat: any) => {
    if (seat.status !== 0) return; // Ghế đã bán hoặc đang khóa thì bỏ qua

    const isSelected = selectedSeats.some(s => s.id === seat.id);
    if (isSelected) {
      setSelectedSeats(selectedSeats.filter(s => s.id !== seat.id));
    } else {
      // Giới hạn tối đa 8 ghế
      if (selectedSeats.length >= 8) {
        setSeatToast("Bạn chỉ được chọn tối đa 8 ghế cho mỗi giao dịch.");
        setTimeout(() => setSeatToast(null), 3000);
        return;
      }
      setSelectedSeats([...selectedSeats, seat]);
    }
  };

  const getSeatColor = (seat: any) => {
    if (seat.status === 99) return 'opacity-0 pointer-events-none border-0'; // Ghế tàng hình (Lối đi)
    if (seat.status !== 0) return 'text-gray-600 bg-gray-800 cursor-not-allowed'; // Đã bán
    
    const isSelected = selectedSeats.some(s => s.id === seat.id);
    if (isSelected) return 'text-green-500 bg-green-900 border-green-500 shadow-[0_0_10px_rgba(34,197,94,0.5)]'; // Đang chọn
    
    if (seat.seat.type === 'VIP') return 'text-yellow-400 hover:text-yellow-300 hover:scale-110 transition-transform'; // VIP
    if (seat.seat.type === 'Sweetbox') return 'text-pink-500 hover:text-pink-400 hover:scale-110 transition-transform'; // Sweetbox
    
    return 'text-white hover:text-gray-300 hover:scale-110 transition-transform'; // Thường
  };

  if (loading) {
    return <div className="py-20 flex justify-center"><div className="animate-spin rounded-full h-12 w-12 border-b-2 border-yellow-400"></div></div>;
  }

  return (
    <div className="w-full max-w-4xl mx-auto flex flex-col items-center">
      {seatToast && (
        <div className="fixed top-6 right-6 z-50 flex items-center gap-3 px-5 py-3.5 rounded-xl shadow-2xl border bg-gray-900/95 border-yellow-500 text-yellow-400 backdrop-blur-md animate-in fade-in slide-in-from-top-4 duration-300">
          <span className="font-semibold text-sm">{seatToast}</span>
        </div>
      )}
      {/* Screen */}
      <div className="flex flex-col items-center mb-12 w-full">
        <Monitor size={48} className="text-gray-500 mb-2" />
        <div className="w-full max-w-2xl h-8 bg-gradient-to-b from-gray-600 to-transparent rounded-t-[50%] blur-sm opacity-50"></div>
        <div className="w-full max-w-2xl border-t-4 border-gray-500 rounded-t-[50%] mt-[-16px]"></div>
        <p className="text-gray-500 uppercase tracking-widest mt-4 font-bold text-sm">Màn hình</p>
      </div>
      {/* Seat Grid */}
      <div className="max-w-4xl mx-auto overflow-x-auto pb-4">
        <div className="min-w-[600px] flex flex-col gap-3">
          {Object.keys(seats).map(row => (
            <div key={row} className="flex items-center justify-center gap-2">
              <div className="w-8 text-center font-bold text-gray-400">{row}</div>
              <div className="flex gap-2">
                {seats[row].map((seat: any) => (
                  <button
                    key={seat.id}
                    onClick={() => toggleSeat(seat)}
                    className={`relative w-10 h-10 flex items-center justify-center rounded-t-lg border border-transparent ${getSeatColor(seat)}`}
                    title={`${row}${seat.seat.number} - ${seat.finalPrice.toLocaleString()}đ`}
                  >
                    <Armchair size={28} />
                    <span className="absolute text-[10px] font-bold text-gray-900 z-10">{seat.seat.number}</span>
                  </button>
                ))}
              </div>
              <div className="w-8 text-center font-bold text-gray-400">{row}</div>
            </div>
          ))}
        </div>
      </div>

      {/* Legend */}
      <div className="mt-12 flex flex-wrap justify-center gap-8 border-t border-gray-800 pt-6">
        <div className="flex items-center gap-2">
          <Armchair size={24} className="text-white" />
          <span className="text-sm text-gray-300">Thường</span>
        </div>
        <div className="flex items-center gap-2">
          <Armchair size={24} className="text-yellow-400" />
          <span className="text-sm text-gray-300">VIP</span>
        </div>
        <div className="flex items-center gap-2">
          <Armchair size={24} className="text-pink-500" />
          <span className="text-sm text-gray-300">Sweetbox</span>
        </div>
        <div className="flex items-center gap-2">
          <Armchair size={24} className="text-green-500" />
          <span className="text-sm text-gray-300">Đang chọn</span>
        </div>
        <div className="flex items-center gap-2">
          <Armchair size={24} className="text-gray-600" />
          <span className="text-sm text-gray-300">Đã bán</span>
        </div>
      </div>
    </div>
  );
}
