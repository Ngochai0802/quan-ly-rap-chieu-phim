"use client";

import { useTrailerStore } from '@/store/useTrailerStore';
import { PlayCircle, Clock, Calendar, Globe, AlertTriangle } from 'lucide-react';
import { useLanguage } from '@/context/LanguageContext';

export default function MovieHero({ movie }: { movie: any }) {
  const { openTrailer } = useTrailerStore();
  const { language, t } = useLanguage();

  const displayTitle = (language === 'en' && movie.titleEn) ? movie.titleEn : movie.title;
  const displayDescription = (language === 'en' && movie.descriptionEn) ? movie.descriptionEn : movie.description;

  return (
    <div className="relative w-full min-h-[70vh] flex items-center pt-20 pb-10">
      {/* Background Banner with Gradient Overlay */}
      <div 
        className="absolute inset-0 z-0 bg-cover bg-center bg-no-repeat"
        style={{ 
          backgroundImage: `url(${movie.imageBannerUrl || movie.imagePosterUrl})`,
          backgroundPosition: 'center 20%'
        }}
      />
      {/* 2 layers of gradient for depth */}
      <div className="absolute inset-0 z-0 bg-gradient-to-t from-black via-black/80 to-black/30" />
      <div className="absolute inset-0 z-0 bg-gradient-to-r from-black via-black/60 to-transparent" />

      {/* Content Container */}
      <div className="container mx-auto px-4 z-10 relative">
        <div className="flex flex-col md:flex-row gap-8 lg:gap-12 items-start">
          
          {/* Poster - Left Column */}
          <div className="w-48 md:w-72 shrink-0 relative group">
            <div className="aspect-[2/3] rounded-xl overflow-hidden shadow-[0_0_40px_rgba(0,0,0,0.8)] border border-white/10 relative">
              <img 
                src={movie.imagePosterUrl} 
                alt={displayTitle}
                className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
              />
              {/* Play Button Overlay */}
              <button 
                onClick={() => openTrailer(movie.trailerUrl)}
                className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300"
              >
                <PlayCircle className="w-16 h-16 text-[var(--color-secondary)] drop-shadow-lg" />
              </button>
            </div>
          </div>

          {/* Details - Right Column */}
          <div className="flex-1 text-white py-4 md:py-8">
            <h1 className="text-4xl md:text-5xl lg:text-6xl font-black uppercase tracking-tight mb-2 text-transparent bg-clip-text bg-gradient-to-r from-white to-gray-400">
              {displayTitle}
            </h1>
            
            {/* Tags Row */}
            <div className="flex flex-wrap items-center gap-3 md:gap-4 text-sm font-medium mb-6">
              {/* Age Restriction Badge */}
              <span className={`px-2 py-1 rounded font-bold ${movie.ageRestriction === 18 ? 'bg-red-600' : movie.ageRestriction === 16 ? 'bg-orange-500' : 'bg-green-600'}`}>
                T{movie.ageRestriction || '13'}
              </span>
              
              {/* Duration */}
              <div className="flex items-center gap-1.5 text-gray-300">
                <Clock className="w-4 h-4 text-[var(--color-secondary)]" />
                <span>{movie.duration} {t('movies.duration')}</span>
              </div>
              
              {/* Country */}
              <div className="flex items-center gap-1.5 text-gray-300">
                <Globe className="w-4 h-4 text-[var(--color-secondary)]" />
                <span>{movie.country}</span>
              </div>

              {/* Release Date */}
              {movie.releaseDate && (
                <div className="flex items-center gap-1.5 text-gray-300">
                  <Calendar className="w-4 h-4 text-[var(--color-secondary)]" />
                  <span>{new Date(movie.releaseDate).toLocaleDateString(language === 'en' ? 'en-US' : 'vi-VN')}</span>
                </div>
              )}
            </div>

            {/* Genres */}
            <div className="flex flex-wrap gap-2 mb-6">
              {movie.genres?.map((g: any, idx: number) => (
                <span key={idx} className="px-3 py-1 bg-white/10 border border-white/20 rounded-full text-xs font-medium tracking-wide">
                  {g.genreName}
                </span>
              ))}
            </div>

            {/* Synopsis */}
            <div className="max-w-3xl mb-8">
              <h3 className="text-lg font-bold text-[var(--color-secondary)] mb-2 uppercase tracking-wider">
                {language === 'en' ? 'Synopsis' : 'Nội dung phim'}
              </h3>
              <p className="text-gray-300 leading-relaxed text-sm md:text-base">
                {displayDescription}
              </p>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-4">
              <button 
                onClick={() => openTrailer(movie.trailerUrl)}
                className="btn btn-outline border-white text-white hover:bg-white hover:text-black flex items-center gap-2"
              >
                <PlayCircle className="w-5 h-5" />
                <span>XEM TRAILER</span>
              </button>
            </div>
          </div>
          
        </div>
      </div>
    </div>
  );
}
