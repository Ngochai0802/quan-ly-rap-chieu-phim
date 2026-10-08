import { notFound } from 'next/navigation';
import MovieHero from './components/MovieHero';
import ShowtimeSelector from './components/ShowtimeSelector';
import { apiUrl } from '@/lib/api';

// ISR: Tái tạo tĩnh (Revalidate) trang này mỗi 60 giây để tối ưu Server (Tránh force-dynamic)
export const revalidate = 60;

export default async function MovieDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  let movie = null;
  try {
    const res = await fetch(apiUrl(`/movies/${id}`), {
      next: { revalidate: 60 } // Double check ISR
    });
    
    if (!res.ok) {
      if (res.status === 404) return notFound();
      throw new Error('Failed to fetch movie');
    }
    
    movie = await res.json();
  } catch (error) {
    console.error("Error fetching movie details:", error);
    return notFound();
  }

  if (!movie) {
    return notFound();
  }

  return (
    <main className="min-h-screen bg-black pb-20">
      {/* 1. Phần Tĩnh (ISR) - Banner và Thông tin phim */}
      <MovieHero movie={movie} />

      {/* 2. Phần Động (Client) - Cỗ máy chốt sale */}
      <div className="container mx-auto px-4 -mt-10 relative z-20">
        <ShowtimeSelector movieId={movie.id} />
      </div>
    </main>
  );
}
