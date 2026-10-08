"use client";

import { useState, useEffect } from "react";
import { Calendar, Film, MapPin, AlertCircle, ChevronDown } from "lucide-react";
import Link from "next/link";
import dayjs from "dayjs";
import 'dayjs/locale/vi';
import { apiUrl } from "@/lib/api";
dayjs.locale('vi');

// Helper tạo 7 ngày
const generateNext7Days = () => {
  const days = [];
  const today = dayjs();
  for (let i = 0; i < 7; i++) {
    days.push(today.add(i, 'day'));
  }
  return days;
};

export default function ShowtimesPage() {
  const [dates] = useState<dayjs.Dayjs[]>(generateNext7Days());
  const [selectedDate, setSelectedDate] = useState<string>(dates[0].format('YYYY-MM-DD'));
  
  const [movies, setMovies] = useState<any[]>([]);
  const [selectedMovie, setSelectedMovie] = useState<string>('');
  
  const [cinemas, setCinemas] = useState<any[]>([]);
  const [selectedCinema, setSelectedCinema] = useState<string>('');

  const [showtimesGrouped, setShowtimesGrouped] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);

  // Load Movies & Cinemas initially
  useEffect(() => {
    const fetchData = async () => {
      try {
        const [moviesRes, cinemasRes] = await Promise.all([
          fetch(apiUrl('/movies?status=NOW_SHOWING&limit=100')),
          fetch(apiUrl('/cinemas'))
        ]);
        if (moviesRes.ok) {
          const m = await moviesRes.json();
          setMovies(m.data || []);
        }
        if (cinemasRes.ok) {
          const c = await cinemasRes.json();
          setCinemas(c);
        }
      } catch (error) {
        console.error("Failed to fetch filters", error);
      }
    };
    fetchData();
  }, []);

  // Fetch showtimes when filters change
  useEffect(() => {
    const fetchShowtimes = async () => {
      if (!selectedCinema) {
        setShowtimesGrouped([]);
        return;
      }

      setIsLoading(true);
      try {
        const res = await fetch(apiUrl(`/showtimes/cinema/${selectedCinema}?date=${selectedDate}`));
        if (res.ok) {
          let data = await res.json();
          
          if (selectedMovie) {
            data = data.filter((m: any) => m.id === selectedMovie);
          }
          
          setShowtimesGrouped(data);
        } else {
          setShowtimesGrouped([]);
        }
      } catch (error) {
        console.error("Error fetching showtimes", error);
        setShowtimesGrouped([]);
      } finally {
        setIsLoading(false);
      }
    };

    fetchShowtimes();
  }, [selectedDate, selectedCinema, selectedMovie]);


  return (
    <div className="min-h-screen bg-[#0b1021] pt-28 pb-20">
      <div className="max-w-6xl mx-auto px-4">
        
        {/* BỘ LỌC NGANG (QUICK BOOKING BAR) */}
        <div className="bg-[#1a1f3c]/80 backdrop-blur-md border border-gray-700 rounded-xl p-4 md:p-6 mb-12 shadow-2xl flex flex-col md:flex-row gap-4 items-end">
          
          {/* 1. Ngày */}
          <div className="flex-1 w-full">
            <label className="flex items-center gap-2 text-[var(--color-secondary)] font-bold mb-2 text-sm uppercase tracking-wider">
              1. Ngày
            </label>
            <div className="relative">
              <select 
                className="w-full bg-[#0b1021] border border-gray-600 text-white font-medium rounded-lg p-3 appearance-none focus:outline-none focus:border-[var(--color-secondary)] transition-colors cursor-pointer"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
              >
                {dates.map((d, i) => {
                  const dayName = d.format('dddd');
                  const capitalizedDayName = dayName.charAt(0).toUpperCase() + dayName.slice(1);
                  return (
                    <option key={`date-${i}`} value={d.format('YYYY-MM-DD')}>
                      {i === 0 ? 'Hôm Nay' : i === 1 ? 'Ngày Mai' : capitalizedDayName} - {d.format('DD/MM')}
                    </option>
                  );
                })}
              </select>
              <ChevronDown className="absolute right-3 top-3.5 w-5 h-5 text-[var(--color-secondary)] pointer-events-none" />
            </div>
          </div>

          {/* 2. Phim */}
          <div className="flex-1 w-full">
            <label className="flex items-center gap-2 text-[var(--color-secondary)] font-bold mb-2 text-sm uppercase tracking-wider">
              2. Phim
            </label>
            <div className="relative">
              <select 
                className="w-full bg-[#0b1021] border border-gray-600 text-white font-medium rounded-lg p-3 appearance-none focus:outline-none focus:border-[var(--color-secondary)] transition-colors cursor-pointer"
                value={selectedMovie}
                onChange={(e) => setSelectedMovie(e.target.value)}
              >
                <option value="">Chọn Phim</option>
                {movies.map((m, idx) => (
                  <option key={`movie-${m.id}-${idx}`} value={m.id}>{m.title}</option>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-3.5 w-5 h-5 text-[var(--color-secondary)] pointer-events-none" />
            </div>
          </div>

          {/* 3. Rạp */}
          <div className="flex-1 w-full">
            <label className="flex items-center gap-2 text-[var(--color-secondary)] font-bold mb-2 text-sm uppercase tracking-wider">
              3. Rạp
            </label>
            <div className="relative">
              <select 
                className="w-full bg-[#0b1021] border border-gray-600 text-white font-medium rounded-lg p-3 appearance-none focus:outline-none focus:border-[var(--color-secondary)] focus:shadow-[0_0_10px_rgba(234,179,8,0.2)] transition-all cursor-pointer"
                value={selectedCinema}
                onChange={(e) => setSelectedCinema(e.target.value)}
              >
                <option value="">Chọn Rạp</option>
                {cinemas.map((cityGroup: any, cityIdx) => (
                  <optgroup key={`city-${cityGroup.city}-${cityIdx}`} label={`--- ${cityGroup.city} ---`} className="bg-gray-800 text-gray-400 font-bold">
                    {cityGroup.cinemas.map((c: any, idx: number) => (
                      <option key={`cinema-${c.id}-${idx}`} value={c.id} className="text-white font-normal">
                        {c.name}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
              <ChevronDown className="absolute right-3 top-3.5 w-5 h-5 text-[var(--color-secondary)] pointer-events-none" />
            </div>
          </div>

        </div>

        <div className="w-full h-px bg-gray-800 mb-12"></div>

        {/* KẾT QUẢ SUẤT CHIẾU */}
        <div className="mt-8">
          {!selectedCinema ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <h2 className="text-2xl font-black uppercase tracking-widest text-[var(--color-secondary)] drop-shadow-[0_0_8px_rgba(234,179,8,0.5)]">
                VUI LÒNG CHỌN RẠP
              </h2>
            </div>
          ) : isLoading ? (
            <div className="flex justify-center items-center py-20">
              <div className="w-10 h-10 border-4 border-[var(--color-secondary)] border-t-transparent rounded-full animate-spin shadow-[0_0_15px_rgba(234,179,8,0.5)]"></div>
            </div>
          ) : showtimesGrouped.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-20 text-center">
              <div className="flex items-center gap-3">
                <AlertCircle className="w-8 h-8 text-[var(--color-secondary)]" />
                <h2 className="text-2xl font-black uppercase tracking-widest text-[var(--color-secondary)] drop-shadow-[0_0_8px_rgba(234,179,8,0.5)]">
                  HIỆN CHƯA CÓ LỊCH CHIẾU
                </h2>
              </div>
            </div>
          ) : (
            <div className="space-y-8">
              {showtimesGrouped.map((movie, mIdx) => (
                <div key={`showtime-movie-${movie.id}-${mIdx}`} className="bg-[#1a1f3c]/40 backdrop-blur-md rounded-xl p-6 flex flex-col md:flex-row gap-8 border border-gray-800 hover:border-gray-600 transition-colors">
                  {/* Poster */}
                  <div className="w-40 h-60 flex-shrink-0 mx-auto md:mx-0 overflow-hidden rounded-lg shadow-lg relative group">
                    <img src={movie.posterUrl} alt={movie.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                    <div className="absolute top-2 left-2 bg-red-600 text-white text-xs font-bold px-2 py-1 rounded shadow-md">
                      {movie.ageRating}
                    </div>
                  </div>
                  
                  {/* Info & Showtimes */}
                  <div className="flex-1">
                    <h2 className="text-3xl font-black text-white mb-2 uppercase tracking-wide">{movie.title}</h2>
                    <div className="flex items-center gap-4 mb-6 text-sm text-gray-400">
                      <span className="flex items-center gap-1"><Film className="w-4 h-4"/> 2D, 3D</span>
                      <span className="w-1 h-1 bg-gray-600 rounded-full"></span>
                      <span>{movie.duration} Phút</span>
                    </div>

                    <div className="space-y-6">
                      {movie.formats.map((formatGrp: any, fIdx: number) => (
                        <div key={`format-${formatGrp.format}-${fIdx}`}>
                          <h4 className="text-sm font-bold text-gray-400 mb-3 uppercase tracking-wider">
                            {formatGrp.format}
                          </h4>
                          <div className="flex flex-wrap gap-3">
                            {formatGrp.showtimes.map((st: any, sIdx: number) => {
                              const time = dayjs(st.startTime).format('HH:mm');
                              const isPast = dayjs(st.startTime).isBefore(dayjs());

                              if (isPast) {
                                return (
                                  <button key={`st-past-${st.id}-${sIdx}`} disabled className="px-5 py-2.5 rounded bg-gray-800 text-gray-500 cursor-not-allowed border border-gray-700 text-lg font-medium opacity-50">
                                    {time}
                                  </button>
                                );
                              }

                              return (
                                <Link href={`/booking/${st.id}`} key={`st-link-${st.id}-${sIdx}`}>
                                  <button className="px-5 py-2.5 rounded bg-transparent text-[var(--color-secondary)] border border-[var(--color-secondary)] hover:bg-[var(--color-secondary)] hover:text-black transition-all font-bold text-lg hover:shadow-[0_0_15px_rgba(234,179,8,0.5)]">
                                    {time}
                                  </button>
                                </Link>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
