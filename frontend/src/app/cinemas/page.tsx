"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, Navigation } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { apiUrl } from "@/lib/api";

export default function CinemasPage() {
  const { t } = useLanguage();
  const [cinemaGroups, setCinemaGroups] = useState<any[]>([]);
  const [activeCity, setActiveCity] = useState<string>("Hồ Chí Minh");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchCinemas = async () => {
      try {
        const res = await fetch(apiUrl("/cinemas"));
        if (res.ok) {
          const data = await res.json();
          setCinemaGroups(data);
          if (data.length > 0) {
            setActiveCity(data[0].city);
          }
        }
      } catch (error) {
        console.error("Failed to fetch cinemas", error);
      } finally {
        setLoading(false);
      }
    };

    fetchCinemas();
  }, []);

  if (loading) {
    return <div className="text-center py-20 text-gray-400 animate-pulse">Đang tải danh sách rạp...</div>;
  }

  const activeGroup = cinemaGroups.find(g => g.city === activeCity);

  return (
    <div className="min-h-screen bg-[#0F172A] pt-24 pb-20 px-4">
      <div className="max-w-7xl mx-auto">
        <h1 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-yellow-400 to-yellow-200 mb-8 text-center uppercase tracking-wider">
          {t('cinemas.title')}
        </h1>

        {/* Tab Thành Phố */}
        <div className="flex justify-center flex-wrap gap-4 mb-12">
          {cinemaGroups.map((group) => (
            <button
              key={group.city}
              onClick={() => setActiveCity(group.city)}
              className={`px-8 py-3 rounded-full font-bold uppercase tracking-wider transition-all duration-300 ${
                activeCity === group.city
                  ? "bg-[var(--color-secondary)] text-[#0F172A] shadow-[0_0_20px_rgba(253,197,0,0.4)]"
                  : "bg-white/5 text-gray-400 hover:bg-white/10 hover:text-white"
              }`}
            >
              {group.city}
            </button>
          ))}
        </div>

        {/* Danh sách rạp */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {activeGroup?.cinemas.map((cinema: any) => (
            <Link 
              href={`/cinemas/${cinema.id}`} 
              key={cinema.id}
              className="group relative rounded-2xl overflow-hidden bg-white/5 border border-white/10 hover:border-[var(--color-secondary)] transition-all duration-300 hover:-translate-y-2 hover:shadow-[0_10px_30px_rgba(253,197,0,0.15)] block"
            >
              {/* Cover Image Fake / Real */}
              <div className="h-48 relative overflow-hidden bg-gray-800">
                <img 
                  src={cinema.imageUrl || "https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?q=80&w=2070&auto=format&fit=crop"}
                  alt={cinema.name}
                  className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110 opacity-70 group-hover:opacity-100"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0F172A] to-transparent"></div>
              </div>

              {/* Nội dung rạp */}
              <div className="p-6 relative">
                <div className="absolute -top-6 right-6 w-12 h-12 bg-[var(--color-secondary)] rounded-full flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                  <Navigation className="w-6 h-6 text-[#0F172A]" />
                </div>
                <h3 className="text-xl font-bold text-white mb-2 group-hover:text-[var(--color-secondary)] transition-colors">
                  {cinema.name}
                </h3>
                <div className="flex items-start gap-2 text-gray-400">
                  <MapPin className="w-5 h-5 flex-shrink-0 mt-0.5 text-gray-500" />
                  <p className="text-sm line-clamp-2">{cinema.address}</p>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
