"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useLanguage } from "@/context/LanguageContext";
import { apiUrl } from "@/lib/api";

export default function PromotionsPage() {
  const { t } = useLanguage();
  const [promotions, setPromotions] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchPromotions = async () => {
      try {
        const res = await fetch(apiUrl("/promotions"));
        if (res.ok) {
          const data = await res.json();
          setPromotions(data);
        }
      } catch (error) {
        console.error("Error fetching promotions:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchPromotions();
  }, []);

  return (
    <div className="min-h-screen bg-[#0b1021] pt-28 pb-20">
      <div className="max-w-6xl mx-auto px-4">
        
        <h1 className="text-4xl md:text-5xl font-black text-center text-white mb-16 uppercase tracking-wider">
          {t('promotions.title')}
        </h1>

        {isLoading ? (
          <div className="flex justify-center items-center py-20">
            <div className="w-12 h-12 border-4 border-[var(--color-secondary)] border-t-transparent rounded-full animate-spin shadow-[0_0_15px_rgba(234,179,8,0.5)]"></div>
          </div>
        ) : promotions.length === 0 ? (
          <div className="text-center text-gray-400 text-xl py-20">
            Hiện tại chưa có chương trình khuyến mãi nào.
          </div>
        ) : (
          <div className="space-y-16">
            {promotions.map((promo, idx) => {
              // Zig-zag layout: Even index -> Text Left, Image Right. Odd index -> Image Left, Text Right.
              const isEven = idx % 2 === 0;

              return (
                <div 
                  key={promo.id} 
                  className={`flex flex-col ${isEven ? 'md:flex-row' : 'md:flex-row-reverse'} gap-8 lg:gap-12 bg-[#1a1f3c]/40 backdrop-blur-md rounded-2xl p-6 lg:p-10 border border-gray-800 shadow-2xl hover:border-gray-600 transition-all duration-500`}
                >
                  
                  {/* Nội dung chữ */}
                  <div className="flex-1 flex flex-col justify-center">
                    <h2 className="text-3xl font-black text-white mb-6 uppercase tracking-wide leading-tight">
                      {promo.name}
                    </h2>
                    
                    {/* Rich text container */}
                    <div 
                      className="text-gray-300 text-lg leading-relaxed mb-8 [&_ul]:list-disc [&_ul]:pl-5 [&_li]:mb-2 [&_p]:mb-4 [&_b]:text-white [&_span]:font-bold max-w-none"
                      dangerouslySetInnerHTML={{ __html: promo.description }}
                    />

                    <div className="mt-auto pt-6">
                      <Link href="/showtimes">
                        <button className="px-8 py-3.5 rounded bg-[var(--color-secondary)] text-black font-black text-lg uppercase tracking-wider hover:bg-yellow-400 hover:shadow-[0_0_20px_rgba(234,179,8,0.6)] transition-all transform hover:-translate-y-1">
                          ĐẶT VÉ NGAY
                        </button>
                      </Link>
                    </div>
                  </div>

                  {/* Ảnh Banner */}
                  <div className="flex-1">
                    <div className="w-full h-[300px] md:h-[400px] rounded-xl overflow-hidden shadow-[0_10px_30px_rgba(0,0,0,0.5)] relative group">
                      <img 
                        src={promo.imageUrl || '/images/default-banner.jpg'} 
                        alt={promo.name} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
                      />
                      {/* Gradient overlay for blending */}
                      <div className="absolute inset-0 bg-gradient-to-t from-[#0b1021]/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
                    </div>
                  </div>

                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
