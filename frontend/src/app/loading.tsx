import React from 'react';

// Reusable Skeleton Card
const SkeletonCard = () => (
  <div className="bg-[var(--color-card-bg)] rounded-xl overflow-hidden border border-[var(--color-border)] animate-pulse">
    {/* Image placeholder */}
    <div className="w-full aspect-[2/3] bg-white/5 relative">
      <div className="absolute top-2 right-2 w-10 h-6 bg-white/10 rounded"></div>
    </div>
    {/* Content placeholder */}
    <div className="p-4 space-y-3">
      <div className="h-6 bg-white/10 rounded w-3/4"></div>
      <div className="h-4 bg-white/5 rounded w-1/2"></div>
      <div className="flex gap-2 mt-2">
        <div className="h-6 bg-white/10 rounded-full w-16"></div>
        <div className="h-6 bg-white/10 rounded-full w-16"></div>
      </div>
    </div>
  </div>
);

export default function Loading() {
  return (
    <div className="w-full">
      {/* 1. Hero Banner Skeleton */}
      <section className="relative w-full h-[600px] overflow-hidden bg-[var(--color-bg-dark)] animate-pulse">
        <div className="absolute bottom-32 left-0 w-full z-20">
          <div className="container mx-auto px-4 md:px-0">
            <div className="h-16 bg-white/10 rounded w-1/2 mb-4"></div>
            <div className="h-6 bg-white/5 rounded w-1/3 mb-2"></div>
            <div className="h-6 bg-white/5 rounded w-1/4 mb-8"></div>
            <div className="h-14 bg-white/10 rounded w-40"></div>
          </div>
        </div>
      </section>

      {/* 2. Quick Booking Bar Skeleton */}
      <section className="relative z-30 mt-8 mb-20 container mx-auto px-4 md:px-0">
        <div className="bg-[var(--color-card-bg)] border border-[var(--color-border)] rounded-xl h-24 animate-pulse"></div>
      </section>

      {/* 3. Phim Đang Chiếu Skeleton */}
      <section className="container mx-auto mb-20 px-4 md:px-0">
        <div className="flex justify-center mb-10">
          <div className="h-10 bg-white/10 rounded w-64 animate-pulse"></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {[1, 2, 3, 4].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </section>

      {/* 4. Phim Sắp Chiếu Skeleton */}
      <section className="container mx-auto mb-20 px-4 md:px-0">
        <div className="flex justify-center mb-10">
          <div className="h-10 bg-white/10 rounded w-64 animate-pulse"></div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {[1, 2, 3, 4].map((i) => (
            <SkeletonCard key={i} />
          ))}
        </div>
      </section>
    </div>
  );
}
