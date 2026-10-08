"use client";

import { useState, useEffect } from 'react';
import { Calendar as CalendarIcon, MapPin, AlertTriangle } from 'lucide-react';
import Link from 'next/link';
import { apiUrl } from '@/lib/api';

// Định dạng ngày triệt tiêu sai số múi giờ (Timezone Mismatch Bug)
const formatLocalDate = (date: Date) => {
  const offset = date.getTimezoneOffset();
  const localDate = new Date(date.getTime() - (offset * 60 * 1000));
  return localDate.toISOString().split('T')[0]; // "2026-07-12"
};

// Tạo mảng 7 ngày tới
const generateNext7Days = () => {
  const days = [];
  const today = new Date();
  for (let i = 0; i < 7; i++) {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    days.push(d);
  }
  return days;
};

const dayNames = ['CN', 'Th 2', 'Th 3', 'Th 4', 'Th 5', 'Th 6', 'Th 7'];
const ALL_CITIES = '__ALL__';

export default function ShowtimeSelector({ movieId }: { movieId: string }) {
  const [dates] = useState<Date[]>(generateNext7Days());
  const [selectedDate, setSelectedDate] = useState<Date>(dates[0]);
  
  const [cities, setCities] = useState<string[]>([]);
  const [selectedCity, setSelectedCity] = useState<string>(ALL_CITIES);
  
  const [showtimesGrouped, setShowtimesGrouped] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // 1. Lấy danh sách Tỉnh/Thành từ API /cinemas (Để tránh mất dấu lựa chọn)
  useEffect(() => {
    const fetchCities = async () => {
      try {
        const res = await fetch(apiUrl('/cinemas'));
        if (res.ok) {
          const cinemas = await res.json();
          // Lọc ra các thành phố duy nhất
          const uniqueCities = Array.from(new Set(cinemas.map((group: any) => group.city).filter(Boolean))) as string[];
          setCities(uniqueCities);
        }
      } catch (error) {
        console.error("Lỗi lấy danh sách tỉnh:", error);
      }
    };
    fetchCities();
  }, []);

  // 2. Lấy Lịch chiếu mỗi khi Ngày hoặc Tỉnh thay đổi
  useEffect(() => {
    const fetchShowtimes = async () => {
      setIsLoading(true);
      try {
        const dateStr = formatLocalDate(selectedDate);
        const params = new URLSearchParams({
          movieId,
          date: dateStr,
        });

        if (selectedCity !== ALL_CITIES) {
          params.set('city', selectedCity);
        }

        const res = await fetch(apiUrl(`/showtimes?${params.toString()}`));
        if (res.ok) {
          const data = await res.json();
          setShowtimesGrouped(data);
        } else {
          setShowtimesGrouped([]);
        }
      } catch (error) {
        console.error("Lỗi lấy lịch chiếu:", error);
        setShowtimesGrouped([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchShowtimes();
  }, [movieId, selectedDate, selectedCity]);

  return (
    <div className="bg-[#111] border border-white/5 rounded-xl p-4 md:p-8 mt-8 shadow-2xl">
      <h2 className="text-2xl font-black text-white uppercase tracking-wider mb-6 flex items-center gap-2">
        <CalendarIcon className="text-[var(--color-secondary)]" />
        Lịch Chiếu Phim
      </h2>

      {/* Tầng 1: Chọn Tỉnh & Chọn Ngày */}
      <div className="flex flex-col md:flex-row gap-6 mb-8">
        
        {/* Bộ lọc Tỉnh */}
        <div className="w-full md:w-64 shrink-0">
          <label className="text-sm text-gray-400 font-medium mb-2 flex items-center gap-1.5">
            <MapPin className="w-4 h-4" /> Khu vực
          </label>
          <select 
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            className="w-full bg-black border border-white/20 text-white rounded-lg p-3 outline-none focus:border-[var(--color-secondary)] transition-colors"
          >
            <option value={ALL_CITIES}>Tất cả khu vực</option>
            {cities.map((city) => (
              <option key={city} value={city}>{city}</option>
            ))}
          </select>
        </div>

        {/* Thanh Date Slider */}
        <div className="flex-1 overflow-hidden">
          <label className="text-sm text-gray-400 font-medium mb-2 block">Ngày chiếu</label>
          <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
            {dates.map((date, idx) => {
              const isSelected = formatLocalDate(date) === formatLocalDate(selectedDate);
              const dayName = idx === 0 ? 'Hôm nay' : dayNames[date.getDay()];
              const dateString = `${date.getDate()}/${date.getMonth() + 1}`;
              
              return (
                <button
                  key={idx}
                  onClick={() => setSelectedDate(date)}
                  className={`flex flex-col items-center justify-center shrink-0 w-20 md:w-24 p-2 rounded-lg border transition-all ${
                    isSelected 
                      ? 'bg-[var(--color-secondary)] border-[var(--color-secondary)] text-black font-bold shadow-[0_0_15px_rgba(255,215,0,0.3)]' 
                      : 'bg-black border-white/10 text-gray-300 hover:border-white/30 hover:bg-white/5'
                  }`}
                >
                  <span className="text-xs uppercase opacity-80">{dayName}</span>
                  <span className={`text-lg md:text-xl ${isSelected ? 'font-black' : 'font-bold'}`}>{dateString}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Tầng 2: Hiển thị Suất Chiếu */}
      <div className="min-h-[200px]">
        {isLoading ? (
          // Skeleton Loading
          <div className="space-y-6">
            {[1, 2].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="h-6 bg-white/10 rounded w-48 mb-4"></div>
                <div className="flex gap-3">
                  <div className="h-10 bg-white/10 rounded w-24"></div>
                  <div className="h-10 bg-white/10 rounded w-24"></div>
                </div>
              </div>
            ))}
          </div>
        ) : showtimesGrouped.length > 0 ? (
          // Dữ liệu rạp
          <div className="space-y-8">
            {showtimesGrouped.map((cinema: any) => (
              <div key={cinema.cinemaId} className="border-b border-white/10 pb-6 last:border-0 last:pb-0">
                <h3 className="text-lg font-bold text-white mb-4 uppercase tracking-wide">
                  {cinema.cinemaName}
                </h3>
                
                {cinema.rooms.map((room: any) => (
                  <div key={room.roomId} className="mb-4 last:mb-0">
                    <p className="text-sm text-gray-400 mb-2">{room.roomName} - 2D Phụ đề</p>
                    <div className="flex flex-wrap gap-3">
                      {room.showtimes.map((st: any) => {
                        const timeString = new Date(st.startTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
                        // Kiểm tra nếu giờ đã qua so với hiện tại
                        const isPast = new Date(st.startTime) < new Date();
                        
                        if (isPast) {
                          return (
                            <button key={st.showtimeId} disabled className="px-4 py-2 bg-white/5 text-gray-500 border border-white/5 rounded cursor-not-allowed">
                              {timeString}
                            </button>
                          );
                        }

                        return (
                          <Link 
                            href={`/booking/${st.showtimeId}`} 
                            key={st.showtimeId}
                            className="px-4 py-2 bg-transparent text-[var(--color-secondary)] border border-[var(--color-secondary)] rounded hover:bg-[var(--color-secondary)] hover:text-black font-bold transition-colors"
                          >
                            {timeString}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        ) : (
          // Empty State
          <div className="text-center py-12 px-4 bg-black/50 rounded-lg border border-dashed border-white/20">
            <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-red-500/10 mb-4">
              <AlertTriangle className="w-6 h-6 text-red-500" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Chưa có suất chiếu!</h3>
            <p className="text-gray-400 max-w-md mx-auto">
              Phim hiện chưa có lịch chiếu vào ngày <strong className="text-white">{selectedDate.toLocaleDateString('vi-VN')}</strong> tại <strong className="text-[var(--color-secondary)]">{selectedCity === ALL_CITIES ? 'tất cả khu vực' : selectedCity}</strong>. Vui lòng chọn ngày hoặc khu vực khác!
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
