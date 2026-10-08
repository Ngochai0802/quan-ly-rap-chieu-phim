"use client";

import { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { MapPin, Phone, Star, Clock, Ticket } from "lucide-react";
import Link from "next/link";
import dayjs from "dayjs";
import "dayjs/locale/vi";
import { apiUrl } from "@/lib/api";

dayjs.locale("vi");

export default function CinemaDetailsPage() {
  const { id } = useParams();
  const router = useRouter();
  
  const [cinema, setCinema] = useState<any>(null);
  const [movies, setMovies] = useState<any[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>(dayjs().format("YYYY-MM-DD"));
  const [loading, setLoading] = useState(true);

  // Sinh danh sách 7 ngày tới
  const dates = Array.from({ length: 7 }).map((_, i) => dayjs().add(i, "day"));

  useEffect(() => {
    const fetchData = async () => {
      try {
        setLoading(true);
        // Lấy chi tiết rạp
        const cinemaRes = await fetch(apiUrl(`/cinemas/${id}`));
        if (cinemaRes.ok) {
          const cinemaData = await cinemaRes.json();
          setCinema(cinemaData);
        } else {
          router.push("/404");
          return;
        }

        // Lấy lịch chiếu (Group sẵn 3 tầng từ Backend)
        const showtimesRes = await fetch(apiUrl(`/showtimes/cinema/${id}?date=${selectedDate}`));
        if (showtimesRes.ok) {
          const showtimesData = await showtimesRes.json();
          setMovies(showtimesData);
        }
      } catch (error) {
        console.error("Failed to fetch data", error);
      } finally {
        setLoading(false);
      }
    };

    if (id) fetchData();
  }, [id, selectedDate, router]);

  if (loading && !cinema) {
    return <div className="text-center py-20 text-gray-400 animate-pulse">Đang tải thông tin rạp...</div>;
  }

  return (
    <div className="min-h-screen bg-[#0F172A] pt-20 pb-20">
      {/* Hero Section */}
      <div className="relative h-[400px]">
        <div className="absolute inset-0 bg-gray-800">
          <img 
            src={cinema?.imageUrl || "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?q=80&w=2070&auto=format&fit=crop"}
            alt={cinema?.name}
            className="w-full h-full object-cover opacity-40"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] via-[#0F172A]/80 to-transparent"></div>
        </div>
        
        <div className="absolute bottom-0 w-full px-4 pb-8">
          <div className="max-w-7xl mx-auto flex flex-col md:flex-row gap-8 items-end">
            <div className="flex-1">
              <h1 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-yellow-200 mb-4 uppercase tracking-wider">
                {cinema?.name}
              </h1>
              <div className="flex flex-col gap-2 text-gray-300">
                <div className="flex items-center gap-2">
                  <MapPin className="w-5 h-5 text-[var(--color-secondary)]" />
                  <span>{cinema?.address}</span>
                </div>
                {cinema?.amenities && (
                  <div className="flex flex-wrap gap-2 mt-2">
                    {cinema.amenities.split(',').map((amenity: string, idx: number) => (
                      <span key={idx} className="px-3 py-1 bg-white/10 border border-white/20 rounded-full text-xs font-semibold text-white">
                        {amenity.trim()}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 mt-8 flex flex-col lg:flex-row gap-8">
        
        {/* Cột trái: Lịch chiếu */}
        <div className="flex-1">
          {/* Bộ chọn ngày */}
          <div className="flex gap-4 overflow-x-auto pb-4 mb-8 scrollbar-hide">
            {dates.map((d) => {
              const isSelected = d.format("YYYY-MM-DD") === selectedDate;
              return (
                <button
                  key={d.format("YYYY-MM-DD")}
                  onClick={() => setSelectedDate(d.format("YYYY-MM-DD"))}
                  className={`flex flex-col items-center min-w-[80px] p-3 rounded-2xl transition-all duration-300 border ${
                    isSelected
                      ? "bg-[var(--color-secondary)] border-[var(--color-secondary)] text-[#0F172A] shadow-[0_0_20px_rgba(253,197,0,0.4)]"
                      : "bg-white/5 border-white/10 text-gray-400 hover:bg-white/10 hover:text-white"
                  }`}
                >
                  <span className="text-sm font-semibold uppercase">{d.format("dddd")}</span>
                  <span className="text-2xl font-black mt-1">{d.format("DD/MM")}</span>
                </button>
              );
            })}
          </div>

          {/* Danh sách Phim */}
          {loading ? (
             <div className="text-center py-10 text-[var(--color-secondary)] animate-pulse">Đang tải lịch chiếu...</div>
          ) : movies.length === 0 ? (
            <div className="text-center py-10 bg-white/5 rounded-2xl border border-white/10">
              <p className="text-gray-400">Không có suất chiếu nào trong ngày này.</p>
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              {movies.map((movie) => (
                <div key={movie.id} className="bg-white/5 border border-white/10 rounded-2xl p-6 flex flex-col sm:flex-row gap-6">
                  {/* Poster Phim */}
                  <div className="w-32 h-48 sm:w-40 sm:h-60 flex-shrink-0 rounded-xl overflow-hidden shadow-lg border border-white/10 relative">
                     <img src={movie.posterUrl || "https://images.unsplash.com/photo-1536440136628-849c177e76a1?q=80&w=2025&auto=format&fit=crop"} alt={movie.title} className="w-full h-full object-cover" />
                     {movie.ageRating && (
                       <div className="absolute top-2 left-2 bg-[#0F172A]/80 backdrop-blur-md px-2 py-0.5 rounded text-xs font-bold text-[var(--color-secondary)] border border-[var(--color-secondary)]/50">
                         {movie.ageRating}
                       </div>
                     )}
                  </div>
                  
                  {/* Thông tin chiếu */}
                  <div className="flex-1">
                    <h3 className="text-2xl font-bold text-white mb-2 uppercase">{movie.title}</h3>
                    <div className="flex items-center gap-4 text-sm text-gray-400 mb-6">
                      <div className="flex items-center gap-1">
                        <Clock className="w-4 h-4" />
                        <span>{movie.duration} phút</span>
                      </div>
                    </div>

                    {/* Gom nhóm Định dạng (2D / IMAX) */}
                    <div className="flex flex-col gap-6">
                      {movie.formats.map((group: any) => (
                        <div key={group.format}>
                          <h4 className="text-[var(--color-secondary)] font-bold mb-3 border-b border-white/10 pb-2 inline-block uppercase text-sm tracking-wider">
                            {group.format}
                          </h4>
                          <div className="flex flex-wrap gap-3">
                            {group.showtimes.map((st: any) => {
                              const time = dayjs(st.startTime).format("HH:mm");
                              const isPast = dayjs(st.startTime).isBefore(dayjs());
                              return (
                                <Link
                                  key={st.id}
                                  href={isPast ? "#" : `/booking/${st.id}`}
                                  className={`px-6 py-2.5 rounded-xl text-center transition-all duration-300 font-bold border ${
                                    isPast
                                      ? "bg-gray-800/50 border-gray-700 text-gray-500 cursor-not-allowed"
                                      : "bg-white/10 border-white/20 text-white hover:bg-[var(--color-secondary)] hover:text-[#0F172A] hover:border-[var(--color-secondary)] hover:shadow-[0_0_15px_rgba(253,197,0,0.4)] hover:-translate-y-1"
                                  }`}
                                  onClick={(e) => {
                                    if (isPast) e.preventDefault();
                                  }}
                                >
                                  {time}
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

        {/* Cột phải: Bản đồ Map */}
        <div className="w-full lg:w-80 flex-shrink-0 flex flex-col gap-6">
          <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden p-1">
            {cinema?.mapUrl ? (
              <iframe 
                src={cinema.mapUrl}
                width="100%" 
                height="300" 
                style={{ border: 0, borderRadius: '12px' }} 
                allowFullScreen={true} 
                loading="lazy" 
                referrerPolicy="no-referrer-when-downgrade"
              ></iframe>
            ) : (
              <div className="w-full h-[300px] bg-gray-800 rounded-xl flex items-center justify-center text-gray-500">
                Chưa có dữ liệu bản đồ
              </div>
            )}
          </div>
        </div>

      </div>
    </div>
  );
}
