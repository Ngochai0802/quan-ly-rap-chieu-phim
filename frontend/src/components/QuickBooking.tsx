"use client";

import { useState, useEffect } from 'react';
import { Film } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLanguage } from '@/context/LanguageContext';
import { apiUrl } from '@/lib/api';

export default function QuickBooking({ cinemas = [] }: { cinemas: any[] }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedCinema, setSelectedCinema] = useState("");
  const [selectedMovie, setSelectedMovie] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedShowtime, setSelectedShowtime] = useState("");

  const [treeData, setTreeData] = useState<any[]>([]);

  // Lấy Cấu trúc Cây khi Rạp thay đổi
  useEffect(() => {
    if (selectedCinema) {
      fetch(apiUrl(`/showtimes/by-cinema?cinemaId=${selectedCinema}`))
        .then(res => res.json())
        .then(data => {
          setTreeData(Array.isArray(data) ? data : []);
        })
        .catch(err => console.error("Error fetching tree:", err));
    } else {
      setTreeData([]);
    }
  }, [selectedCinema]);

  const handleBooking = () => {
    if (!selectedShowtime) {
      alert("Vui lòng chọn đầy đủ thông tin để tiến hành Đặt vé!");
      return;
    }
    router.push(`/booking/${selectedShowtime}`);
  };

  // Dữ liệu cho các Dropdown
  const cinemaOptions = cinemas?.find((c: any) => c.city === selectedCity)?.cinemas || [];
  const movieOptions = Array.isArray(treeData) ? treeData : [];
  const dateOptions = movieOptions.find((m: any) => m.id === selectedMovie)?.dates || [];
  const showtimeOptions = dateOptions.find((d: any) => d.date === selectedDate)?.showtimes || [];

  return (
    <div className="bg-[var(--color-primary)] border-2 border-[var(--color-border)] rounded-xl shadow-2xl p-6 flex flex-col xl:flex-row items-center justify-between gap-4">
      <div className="flex items-center gap-3 w-full xl:w-auto">
        <div className="w-10 h-10 rounded-full bg-[var(--color-secondary)] flex items-center justify-center flex-shrink-0">
          <Film className="w-5 h-5 text-black" />
        </div>
        <h2 className="text-xl font-black text-[var(--color-secondary)] uppercase whitespace-nowrap">{t('quickBooking.title')}</h2>
      </div>
      
      <div className="flex-1 grid grid-cols-1 md:grid-cols-5 gap-3 w-full">
        {/* Dropdown 1: Chọn Khu Vực */}
        <select 
          value={selectedCity}
          onChange={(e) => {
            setSelectedCity(e.target.value);
            setSelectedCinema("");
            setSelectedMovie("");
            setSelectedDate("");
            setSelectedShowtime("");
          }}
          className="bg-[var(--color-card-bg)] border border-[var(--color-border)] text-white text-sm rounded-lg block w-full p-3 focus:ring-[var(--color-secondary)] focus:border-[var(--color-secondary)] outline-none"
        >
          <option value="">1. Chọn khu vực</option>
          {cinemas.map((group: any) => (
            <option key={group.city} value={group.city}>{group.city}</option>
          ))}
        </select>

        {/* Dropdown 2: Chọn Rạp */}
        <select 
          value={selectedCinema}
          onChange={(e) => {
            setSelectedCinema(e.target.value);
            setSelectedMovie("");
            setSelectedDate("");
            setSelectedShowtime("");
          }}
          disabled={!selectedCity}
          className="bg-[var(--color-card-bg)] border border-[var(--color-border)] text-white text-sm rounded-lg block w-full p-3 focus:ring-[var(--color-secondary)] focus:border-[var(--color-secondary)] outline-none disabled:opacity-50"
        >
          <option value="">2. Chọn rạp</option>
          {cinemaOptions.map((c: any) => (
            <option key={c.id} value={c.id}>{c.name}</option>
          ))}
        </select>

        {/* Dropdown 3: Chọn Phim */}
        <select 
          value={selectedMovie}
          onChange={(e) => {
            setSelectedMovie(e.target.value);
            setSelectedDate("");
            setSelectedShowtime("");
          }}
          disabled={!selectedCinema || movieOptions.length === 0}
          className="bg-[var(--color-card-bg)] border border-[var(--color-border)] text-white text-sm rounded-lg block w-full p-3 focus:ring-[var(--color-secondary)] focus:border-[var(--color-secondary)] outline-none disabled:opacity-50"
        >
          <option value="">{selectedCinema && movieOptions.length === 0 ? "Không có lịch chiếu" : "3. Chọn phim"}</option>
          {movieOptions.map((m: any) => (
            <option key={m.id} value={m.id}>{m.title}</option>
          ))}
        </select>

        {/* Dropdown 4: Chọn Ngày */}
        <select 
          value={selectedDate}
          onChange={(e) => {
            setSelectedDate(e.target.value);
            setSelectedShowtime("");
          }}
          disabled={!selectedMovie}
          className="bg-[var(--color-card-bg)] border border-[var(--color-border)] text-white text-sm rounded-lg block w-full p-3 focus:ring-[var(--color-secondary)] focus:border-[var(--color-secondary)] outline-none disabled:opacity-50"
        >
          <option value="">4. Chọn ngày</option>
          {dateOptions.map((d: any) => (
            <option key={d.date} value={d.date}>{d.date.split('-').reverse().join('/')}</option>
          ))}
        </select>

        {/* Dropdown 5: Chọn Suất */}
        <select 
          value={selectedShowtime}
          onChange={(e) => setSelectedShowtime(e.target.value)}
          disabled={!selectedDate}
          className="bg-[var(--color-card-bg)] border border-[var(--color-border)] text-white text-sm rounded-lg block w-full p-3 focus:ring-[var(--color-secondary)] focus:border-[var(--color-secondary)] outline-none disabled:opacity-50"
        >
          <option value="">5. Chọn suất</option>
          {showtimeOptions.map((st: any) => {
            const timeStr = new Date(st.startTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
            return (
              <option key={st.id} value={st.id}>{timeStr} ({st.roomName})</option>
            );
          })}
        </select>
      </div>

      <button 
        onClick={handleBooking}
        className="btn btn-primary px-8 py-3 w-full xl:w-auto whitespace-nowrap text-lg font-bold disabled:opacity-50 disabled:cursor-not-allowed"
        disabled={!selectedShowtime}
      >
        ĐẶT NGAY
      </button>
    </div>
  );
}
