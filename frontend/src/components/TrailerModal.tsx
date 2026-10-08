"use client";

import { useTrailerStore } from '@/store/useTrailerStore';
import { X } from 'lucide-react';
import { useEffect } from 'react';

// Hàm bóc tách URL chuẩn Senior (dùng Regex)
function getYouTubeEmbedUrl(url: string | null) {
  if (!url) return null;
  // Bắt mọi định dạng YouTube ID (11 ký tự)
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);

  if (match && match[2].length === 11) {
    return `https://www.youtube.com/embed/${match[2]}?autoplay=1`;
  }
  return null; // Fallback nếu không parse được
}

export default function TrailerModal() {
  const { isOpen, trailerUrl, closeTrailer } = useTrailerStore();

  // Khóa cuộn trang (scroll) khi bật Modal
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null; // Tránh lỗi Nhạc Ma bằng Conditional Rendering

  const embedUrl = getYouTubeEmbedUrl(trailerUrl);

  return (
    <div 
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
      onClick={closeTrailer} // Bấm ra ngoài khoảng đen sẽ đóng
    >
      <div 
        className="relative w-full max-w-5xl aspect-video bg-black rounded-lg shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()} // Ngăn sự kiện đóng khi bấm vào khung video
      >
        <button 
          onClick={closeTrailer}
          className="absolute -top-12 right-0 text-white hover:text-red-500 transition-colors bg-transparent border-none outline-none z-50 md:top-4 md:right-4 md:bg-black/50 md:p-2 md:rounded-full"
          title="Đóng Trailer"
        >
          <X className="w-8 h-8" />
        </button>

        {embedUrl ? (
          <iframe
            className="w-full h-full border-none"
            src={embedUrl}
            title="YouTube video player"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            allowFullScreen
          ></iframe>
        ) : (
          <div className="flex items-center justify-center w-full h-full text-white text-xl">
            Trailer đang cập nhật...
          </div>
        )}
      </div>
    </div>
  );
}
