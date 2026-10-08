import Link from 'next/link';
import { CalendarClock } from 'lucide-react';

export default function SpecialShowtimesPage() {
  return (
    <main className="min-h-screen bg-[#0b1021] pt-28 pb-20 text-white">
      <section className="container mx-auto px-4 max-w-3xl text-center">
        <CalendarClock className="mx-auto mb-5 h-14 w-14 text-[var(--color-secondary)]" />
        <p className="text-sm font-bold uppercase tracking-wider text-[var(--color-secondary)]">Suất chiếu đặc biệt</p>
        <h1 className="mt-3 text-4xl md:text-5xl font-black uppercase">Đang cập nhật</h1>
        <p className="mt-4 text-gray-300 leading-7">
          Các suất chiếu đặc biệt sẽ được mở rộng trong phiên bản quản trị lịch chiếu.
          Hiện tại bạn có thể xem toàn bộ lịch chiếu đang hoạt động.
        </p>
        <Link href="/showtimes" className="mt-8 inline-flex rounded-lg bg-[var(--color-secondary)] px-6 py-3 font-bold text-black">
          Xem lịch chiếu
        </Link>
      </section>
    </main>
  );
}

