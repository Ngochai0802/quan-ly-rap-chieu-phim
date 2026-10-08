import MovieCard from '@/components/MovieCard';
import QuickBooking from '@/components/QuickBooking';
import Link from 'next/link';
import { Film } from 'lucide-react';
import { apiUrl } from '@/lib/api';

const EmptyState = ({ message }: { message: string }) => (
  <div className="col-span-full py-16 flex flex-col items-center justify-center text-gray-400 bg-[var(--color-card-bg)] rounded-2xl border border-[var(--color-border)] border-dashed">
    <Film className="w-16 h-16 mb-4 opacity-30" />
    <p className="text-lg font-medium text-white/70">{message}</p>
    <p className="text-sm mt-2 mb-6">Chúng tôi đang cập nhật thêm nội dung mới. Vui lòng quay lại sau nhé!</p>
    <Link href="/showtimes" className="btn btn-outline border-[var(--color-secondary)] text-[var(--color-secondary)] hover:bg-[var(--color-secondary)] hover:text-black">
      Xem Lịch Chiếu Ngày Mai
    </Link>
  </div>
);

export default async function Home() {
  // Fetch real data from backend
  let nowShowingMovies = [];
  let comingSoonMovies = [];
  let cinemas = [];
  let promotions = [];

  try {
    const [nowRes, soonRes, cinemaRes, promoRes] = await Promise.all([
      fetch(apiUrl('/movies?status=NOW_SHOWING&limit=20'), { cache: 'no-store' }),
      fetch(apiUrl('/movies?status=COMING_SOON&limit=4'), { cache: 'no-store' }),
      fetch(apiUrl('/cinemas'), { cache: 'no-store' }),
      fetch(apiUrl('/promotions'), { next: { revalidate: 3600 } })
    ]);
    
    if(nowRes.ok) { const data = await nowRes.json(); nowShowingMovies = data.data || []; }
    if(soonRes.ok) { const data = await soonRes.json(); comingSoonMovies = data.data || []; }
    if(cinemaRes.ok) { cinemas = await cinemaRes.json(); }
    if(promoRes.ok) { promotions = await promoRes.json(); }
  } catch (e) {
    console.error("Backend not running or fetch failed", e);
  }

  const bannerMovie = nowShowingMovies.find((m: any) => m.isBanner) || nowShowingMovies[0];

  return (
    <div className="w-full">
      {/* 1. Hero Banner */}
      {bannerMovie ? (
        <section className="relative w-full h-[600px] overflow-hidden bg-black">
          <div className="absolute inset-0 bg-gradient-to-t from-[var(--color-bg-dark)] via-transparent to-transparent z-10" />
          <img 
            src={bannerMovie.imageBannerUrl || bannerMovie.imagePosterUrl} 
            alt={bannerMovie.title}
            className="w-full h-full object-cover opacity-80"
          />
          <div className="absolute bottom-32 left-0 w-full z-20">
            <div className="container mx-auto px-4 md:px-0">
              <h1 className="text-5xl md:text-7xl font-black text-white drop-shadow-lg mb-4 uppercase max-w-4xl">{bannerMovie.title}</h1>
              <p className="text-xl text-gray-200 drop-shadow-md mb-8 max-w-2xl line-clamp-2">{bannerMovie.description}</p>
              <Link href={`/movies/${bannerMovie.id}`} className="btn btn-primary inline-flex text-lg px-12 py-4">
                Đặt Vé Ngay
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <section className="relative w-full h-[600px] bg-[var(--color-card-bg)] flex items-center justify-center">
          <p className="text-2xl text-gray-500">Chưa có phim nổi bật</p>
        </section>
      )}

      {/* 2. Quick Booking Bar (ĐẶT VÉ NHANH) - Sát dưới Banner */}
      <section className="relative z-30 mt-8 mb-20 container mx-auto">
        <QuickBooking cinemas={cinemas} />
      </section>

      {/* 3. Phim Đang Chiếu */}
      <section className="container mx-auto mb-20">
        <h2 className="text-3xl font-black text-center mb-10 text-white uppercase tracking-wider relative inline-block left-1/2 -translate-x-1/2">
          Phim Đang Chiếu
          <span className="absolute -bottom-3 left-1/4 w-1/2 h-1 bg-[var(--color-secondary)] rounded"></span>
        </h2>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {nowShowingMovies.length > 0 ? (
            nowShowingMovies.slice(0, 4).map((movie: any) => (
              <MovieCard key={movie.id} movie={movie} />
            ))
          ) : (
            <EmptyState message="Hiện tại chưa có phim nào đang chiếu." />
          )}
        </div>
        <div className="text-center">
          <Link href="/movies?status=NOW_SHOWING" className="inline-block btn btn-outline border-white text-white hover:bg-white hover:text-black">XEM THÊM</Link>
        </div>
      </section>

      {/* 4. Phim Sắp Chiếu */}
      <section className="container mx-auto mb-20">
        <h2 className="text-3xl font-black text-center mb-10 text-white uppercase tracking-wider relative inline-block left-1/2 -translate-x-1/2">
          Phim Sắp Chiếu
          <span className="absolute -bottom-3 left-1/4 w-1/2 h-1 bg-[var(--color-secondary)] rounded"></span>
        </h2>
        
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          {comingSoonMovies.length > 0 ? (
            comingSoonMovies.map((movie: any) => (
              <MovieCard key={movie.id} movie={movie} isComingSoon={true} />
            ))
          ) : (
            <EmptyState message="Hiện tại chưa có thông tin phim sắp chiếu." />
          )}
        </div>
        <div className="text-center">
          <Link href="/movies?status=COMING_SOON" className="inline-block btn btn-outline border-white text-white hover:bg-white hover:text-black">XEM THÊM</Link>
        </div>
      </section>

      {/* 5. Khuyến Mãi */}
      <section className="container mx-auto mb-20">
        <h2 className="text-3xl font-black text-center mb-10 text-white uppercase tracking-wider relative inline-block left-1/2 -translate-x-1/2">
          Khuyến Mãi
          <span className="absolute -bottom-3 left-1/4 w-1/2 h-1 bg-[var(--color-secondary)] rounded"></span>
        </h2>
        
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {promotions.length > 0 ? (
            promotions.map((promo: any) => (
              <div key={promo.id} className="rounded-xl overflow-hidden relative group cursor-pointer aspect-video bg-[var(--color-card-bg)]">
                {promo.imageUrl ? (
                  <img src={promo.imageUrl} alt={promo.name} className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                ) : (
                  <div className="absolute inset-0 w-full h-full flex flex-col items-center justify-center opacity-50">
                    <Film className="w-10 h-10 mb-2" />
                    <span>Không có ảnh</span>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent opacity-80 group-hover:opacity-100 transition-opacity"></div>
                <div className="absolute bottom-4 left-4 right-4 z-10">
                  <h3 className="text-xl font-bold text-white drop-shadow-md">{promo.name}</h3>
                  <p className="text-white/80 text-sm drop-shadow line-clamp-2">
                    {promo.description.replace(/<[^>]*>?/gm, '')}
                  </p>
                </div>
              </div>
            ))
          ) : (
            <div className="col-span-3">
               <EmptyState message="Hiện tại chưa có chương trình khuyến mãi nào." />
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
