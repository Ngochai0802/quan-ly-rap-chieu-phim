import { notFound } from 'next/navigation';
import BookingManager from './components/BookingManager';
import { apiUrl } from '@/lib/api';

export const revalidate = 0; // Luôn lấy dữ liệu mới nhất (chống stale data)

async function getShowtimeDetails(id: string) {
  try {
    const res = await fetch(apiUrl(`/showtimes/${id}`), {
      cache: 'no-store'
    });
    if (!res.ok) return null;
    return res.json();
  } catch (error) {
    return null;
  }
}

export default async function BookingPage({ params }: { params: Promise<{ showtimeId: string }> }) {
  const resolvedParams = await params;
  const data = await getShowtimeDetails(resolvedParams.showtimeId);
  
  if (!data || !data.showtime) {
    notFound();
  }

  const { showtime, priceSettings } = data;
  const movie = showtime.movie;
  const cinema = showtime.room.cinema;

  // Xử lý logic giờ chiếu
  const startTime = new Date(showtime.startTime);
  const timeString = startTime.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' });
  const dateString = startTime.toLocaleDateString('vi-VN', { weekday: 'long', day: '2-digit', month: '2-digit' });

  return (
    <div className="min-h-screen bg-gray-950 text-white pb-32">
      {/* Mini Banner Header */}
      <div className="bg-gray-900 border-b border-gray-800 sticky top-0 z-50">
        <div className="container mx-auto px-4 py-3 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-yellow-400 uppercase">{movie.title}</h1>
            <p className="text-sm text-gray-400">
              {timeString} | {dateString} - {cinema.name} - {showtime.room.name}
            </p>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 py-8">
        <BookingManager 
          showtimeId={showtime.id} 
          basePrice={Number(showtime.basePrice)} 
          priceSettings={priceSettings} 
          startTime={showtime.startTime}
        />
      </div>
    </div>
  );
}
