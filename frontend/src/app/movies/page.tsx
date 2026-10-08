import MovieCard from '@/components/MovieCard';
import Link from 'next/link';
import { apiUrl } from '@/lib/api';

export const dynamic = 'force-dynamic';

export default async function MoviesPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string, search?: string }>;
}) {
  const params = await searchParams;
  const status = params.status || 'NOW_SHOWING';
  const search = params.search || '';
  
  let movies = [];
  try {
    // Lấy tối đa 50 phim để lấp đầy trang
    let url = apiUrl(`/movies?status=${status}&limit=50`);
    if (search) {
      url += `&search=${encodeURIComponent(search)}`;
    }
    const res = await fetch(url, { cache: 'no-store' });
    if (res.ok) {
      const data = await res.json();
      movies = data.data || [];
    }
  } catch (error) {
    console.error("Fetch movies failed:", error);
  }

  const title = status === 'NOW_SHOWING' ? 'Phim Đang Chiếu' : 'Phim Sắp Chiếu';

  return (
    <div className="pt-28 pb-20 container mx-auto px-4 min-h-screen">
      
      {/* Header & Tabs */}
      <div className="flex flex-col md:flex-row items-center justify-between border-b border-[var(--color-border)] pb-4 mb-10 gap-4">
        <h1 className="text-4xl font-black text-white uppercase tracking-wider">
          {search ? `Kết quả tìm kiếm cho "${search}"` : title}
        </h1>
        <div className="flex bg-black p-1 rounded-lg">
          <Link
            href="/movies?status=NOW_SHOWING" 
            className={`px-6 py-2 rounded-md font-bold text-sm uppercase transition-colors ${status === 'NOW_SHOWING' ? 'bg-[var(--color-secondary)] text-black' : 'text-gray-400 hover:text-white'}`}
          >
            Đang Chiếu
          </Link>
          <Link
            href="/movies?status=COMING_SOON" 
            className={`px-6 py-2 rounded-md font-bold text-sm uppercase transition-colors ${status === 'COMING_SOON' ? 'bg-[var(--color-secondary)] text-black' : 'text-gray-400 hover:text-white'}`}
          >
            Sắp Chiếu
          </Link>
        </div>
      </div>

      {/* Grid Danh Sách Phim */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
        {movies.length > 0 ? (
          movies.map((movie: any) => (
            <MovieCard 
              key={movie.id} 
              movie={movie} 
              isComingSoon={status === 'COMING_SOON'} 
            />
          ))
        ) : (
          <div className="col-span-full py-20 text-center">
            <div className="inline-block p-6 rounded-lg bg-black/30 border border-[var(--color-border)]">
              <p className="text-xl text-gray-400">Không tìm thấy bộ phim nào trong danh mục này.</p>
              <Link href="/" className="inline-block mt-4 text-[var(--color-secondary)] hover:underline">
                Quay về trang chủ
              </Link>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
