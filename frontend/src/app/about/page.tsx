import Link from 'next/link';
import { Building2, ShieldCheck, Sparkles } from 'lucide-react';

export default function AboutPage() {
  return (
    <main className="min-h-screen bg-[#0b1021] pt-28 pb-20 text-white">
      <section className="container mx-auto px-4 max-w-5xl">
        <div className="mb-10">
          <p className="text-sm font-bold uppercase tracking-wider text-[var(--color-secondary)]">Về chúng tôi</p>
          <h1 className="mt-3 text-4xl md:text-5xl font-black uppercase">HAIBAO Cinema</h1>
          <p className="mt-4 max-w-3xl text-gray-300 leading-7">
            HAIBAO Cinema là đồ án mô phỏng nền tảng đặt vé và vận hành chuỗi rạp chiếu phim thông minh,
            tập trung vào trải nghiệm khách hàng, quản lý lịch chiếu, giữ ghế an toàn và thanh toán điện tử.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {[
            { icon: Building2, title: 'Chuỗi rạp', text: 'Quản lý rạp, phòng chiếu, ghế và lịch chiếu theo từng khu vực.' },
            { icon: ShieldCheck, title: 'Đặt vé an toàn', text: 'Giữ ghế bằng Redis lock, hạn chế bán trùng ghế trong luồng đặt vé.' },
            { icon: Sparkles, title: 'AI hỗ trợ', text: 'Chatbot tra cứu lịch chiếu từ dữ liệu thật thay vì trả lời tĩnh.' },
          ].map((item) => (
            <div key={item.title} className="rounded-lg border border-gray-800 bg-[#12172b] p-6">
              <item.icon className="mb-4 h-8 w-8 text-[var(--color-secondary)]" />
              <h2 className="text-lg font-bold">{item.title}</h2>
              <p className="mt-2 text-sm leading-6 text-gray-400">{item.text}</p>
            </div>
          ))}
        </div>

        <Link href="/" className="mt-10 inline-flex rounded-lg bg-[var(--color-secondary)] px-6 py-3 font-bold text-black">
          Quay về trang chủ
        </Link>
      </section>
    </main>
  );
}

