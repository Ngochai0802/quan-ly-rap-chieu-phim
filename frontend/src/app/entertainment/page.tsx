import Link from 'next/link';
import { Film, Popcorn, TicketPercent } from 'lucide-react';

export default function EntertainmentPage() {
  return (
    <main className="min-h-screen bg-[#0b1021] pt-28 pb-20 text-white">
      <section className="container mx-auto px-4 max-w-5xl">
        <p className="text-sm font-bold uppercase tracking-wider text-[var(--color-secondary)]">Giải trí</p>
        <h1 className="mt-3 text-4xl md:text-5xl font-black uppercase">Không gian điện ảnh</h1>
        <p className="mt-4 max-w-3xl text-gray-300 leading-7">
          Khu vực này dành cho các nội dung mở rộng như sự kiện điện ảnh, combo bắp nước nổi bật
          và trải nghiệm thành viên. Phiên bản hiện tại ưu tiên hoàn thiện luồng đặt vé cốt lõi.
        </p>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            { icon: Film, title: 'Phim nổi bật' },
            { icon: Popcorn, title: 'Combo rạp' },
            { icon: TicketPercent, title: 'Ưu đãi thành viên' },
          ].map((item) => (
            <div key={item.title} className="rounded-lg border border-gray-800 bg-[#12172b] p-6">
              <item.icon className="mb-4 h-8 w-8 text-[var(--color-secondary)]" />
              <h2 className="text-lg font-bold">{item.title}</h2>
              <p className="mt-2 text-sm text-gray-400">Đang được chuẩn bị cho phiên bản tiếp theo.</p>
            </div>
          ))}
        </div>

        <Link href="/movies" className="mt-10 inline-flex rounded-lg bg-[var(--color-secondary)] px-6 py-3 font-bold text-black">
          Xem phim đang chiếu
        </Link>
      </section>
    </main>
  );
}

