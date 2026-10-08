import Link from 'next/link';
import { Crown, Gift, Star } from 'lucide-react';

export default function MembershipPage() {
  return (
    <main className="min-h-screen bg-[#0b1021] pt-28 pb-20 text-white">
      <section className="container mx-auto px-4 max-w-5xl">
        <p className="text-sm font-bold uppercase tracking-wider text-[var(--color-secondary)]">Membership</p>
        <h1 className="mt-3 text-4xl md:text-5xl font-black uppercase">Thành viên HAIBAO</h1>
        <p className="mt-4 max-w-3xl text-gray-300 leading-7">
          Hệ thống đã có nền tảng hồ sơ khách hàng, điểm tích lũy và hạng thành viên.
          Các ưu đãi chuyên sâu sẽ được mở rộng sau khi luồng đặt vé V1 ổn định.
        </p>

        <div className="mt-10 grid gap-4 md:grid-cols-3">
          {[
            { icon: Star, title: 'Classic', text: 'Hạng mặc định cho khách hàng mới.' },
            { icon: Gift, title: 'VIP', text: 'Mở khóa khi tích lũy đủ điểm theo chính sách rạp.' },
            { icon: Crown, title: 'VVIP', text: 'Hạng cao nhất dành cho khách hàng thân thiết.' },
          ].map((tier) => (
            <div key={tier.title} className="rounded-lg border border-gray-800 bg-[#12172b] p-6">
              <tier.icon className="mb-4 h-8 w-8 text-[var(--color-secondary)]" />
              <h2 className="text-lg font-bold">{tier.title}</h2>
              <p className="mt-2 text-sm leading-6 text-gray-400">{tier.text}</p>
            </div>
          ))}
        </div>

        <Link href="/profile" className="mt-10 inline-flex rounded-lg bg-[var(--color-secondary)] px-6 py-3 font-bold text-black">
          Xem tài khoản của tôi
        </Link>
      </section>
    </main>
  );
}

