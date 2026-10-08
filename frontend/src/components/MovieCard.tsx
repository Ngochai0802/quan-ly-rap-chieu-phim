"use client";

import { useState } from 'react';
import { PlayCircle, Clock, Globe, Subtitles, Tag, ChevronRight } from 'lucide-react';
import { useTrailerStore } from '@/store/useTrailerStore';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';

export default function MovieCard({ movie, isComingSoon = false }: { movie: any, isComingSoon?: boolean }) {
  const { language, t } = useLanguage();
  const [imgSrc, setImgSrc] = useState(movie.imagePosterUrl || '/images/fallback.jpg');
  const openTrailer = useTrailerStore(state => state.openTrailer);

  const displayTitle = (language === 'en' && movie.titleEn) ? movie.titleEn : movie.title;

  // Xử lý genres array thành chuỗi
  const genresStr = movie.genres?.map((g: any) => g.genreName || g).join(', ') || 'N/A';
  const ageBadge = movie.ageRestriction || 'P';
  const formatBadge = movie.format || '2D';

  return (
    <div className="flex flex-col gap-3 group">
      {/* Poster Container */}
      <Link href={`/movies/${movie.id}`} className="relative aspect-[2/3] rounded-lg overflow-hidden bg-gray-900 border border-gray-700 shadow-xl cursor-pointer block">
        {/* Poster Image */}
        <img 
          src={imgSrc} 
          alt={displayTitle} 
          onError={() => {
             if (imgSrc !== '/images/fallback.jpg') setImgSrc('/images/fallback.jpg');
          }}
          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700" 
        />

        {/* Badge Độ tuổi & Định dạng (Góc trái trên) */}
        <div className="absolute top-0 left-0 flex overflow-hidden rounded-br-lg shadow-md z-10">
          <div className="bg-orange-500 text-white text-xs font-bold px-2 py-1 flex items-center justify-center">
            {formatBadge}
          </div>
          <div className="bg-red-600 text-white text-xs font-bold px-2 py-1 flex items-center justify-center border-l border-white/20">
            {ageBadge}
          </div>
        </div>

        {/* Hover Overlay */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/95 via-black/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-4">
          <h3 className="text-white font-bold text-lg mb-4 leading-tight uppercase">
            {displayTitle} ({ageBadge})
          </h3>
          
          <div className="space-y-2 text-sm text-gray-300">
            <div className="flex items-start gap-2">
              <Tag className="w-4 h-4 mt-0.5 text-yellow-400 shrink-0" />
              <span>{genresStr}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-yellow-400 shrink-0" />
              <span>{movie.duration ? `${movie.duration} ${t('movies.duration')}` : 'N/A'}</span>
            </div>
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-yellow-400 shrink-0" />
              <span>{movie.country || 'N/A'}</span>
            </div>
            <div className="flex items-center gap-2">
              <Subtitles className="w-4 h-4 text-yellow-400 shrink-0" />
              <span>{movie.language || 'N/A'}</span>
            </div>
          </div>

          <button className="absolute right-4 bottom-8 p-2 rounded-full border border-white/30 text-white hover:bg-white/20 transition">
             <ChevronRight className="w-5 h-5" />
          </button>
        </div>
      </Link>

      {/* Thông tin bên dưới (Text + Buttons) */}
      <div className="text-center px-1">
        <Link href={`/movies/${movie.id}`}>
          <h3 className="font-bold text-sm text-[var(--color-secondary)] hover:text-white uppercase mb-3 truncate transition-colors" title={displayTitle}>
            {displayTitle} ({ageBadge})
          </h3>
        </Link>
        {isComingSoon && movie.releaseDate && (
          <p className="text-xs text-gray-400 mb-2">
            {language === 'en' ? 'Release: ' : 'Khởi chiếu: '}
            {new Date(movie.releaseDate).toLocaleDateString(language === 'en' ? 'en-US' : 'vi-VN')}
          </p>
        )}
        
        <div className="flex items-center justify-between gap-2">
          <button 
            onClick={() => openTrailer(movie.trailerUrl)}
            className="flex items-center gap-1.5 text-gray-300 hover:text-white transition-colors text-xs font-medium uppercase group/btn"
          >
            <PlayCircle className="w-5 h-5 text-gray-400 group-hover/btn:text-red-500 transition-colors" />
            <span className="border-b border-transparent group-hover/btn:border-white">Trailer</span>
          </button>
          
          {isComingSoon ? (
            <Link href={`/movies/${movie.id}`} className="border border-white/50 hover:border-white hover:bg-white/10 text-white font-bold text-xs px-3 py-2 rounded uppercase transition-colors inline-block text-center">
              {t('movies.viewDetails')}
            </Link>
          ) : (
            <Link href={`/movies/${movie.id}`} className="bg-[var(--color-secondary)] hover:bg-yellow-400 text-black font-bold text-xs px-4 py-2 rounded uppercase transition-colors inline-block text-center">
              {t('movies.bookTicket')}
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
