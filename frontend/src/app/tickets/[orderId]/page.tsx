'use client';

import React, { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { AlertTriangle, CheckCircle2, Ticket, Calendar, Clock, Download, Home } from 'lucide-react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';
import { apiUrl } from '@/lib/api';
import { ORDER_STATUS } from '@/lib/status';

const getBlockedTicketCopy = (status?: string) => {
  switch (status) {
    case ORDER_STATUS.PENDING:
      return {
        title: 'Đơn đang chờ thanh toán',
        message: 'Vé chỉ được xuất sau khi hệ thống xác nhận thanh toán thành công.',
        actionLabel: 'Quay lại thanh toán',
      };
    case ORDER_STATUS.PARTIALLY_PAID:
      return {
        title: 'Đơn thanh toán chưa đủ',
        message: 'Hệ thống đã nhận giao dịch nhưng số tiền chưa khớp với tổng đơn. Vui lòng kiểm tra lại tại trang thanh toán.',
        actionLabel: 'Kiểm tra thanh toán',
      };
    case ORDER_STATUS.CANCELLED:
    case ORDER_STATUS.EXPIRED:
      return {
        title: 'Đơn không còn hiệu lực',
        message: 'Đơn này đã bị hủy hoặc quá thời gian giữ ghế nên không thể xuất vé.',
        actionLabel: 'Về trang chủ',
      };
    default:
      return {
        title: 'Chưa thể xuất vé',
        message: 'Trạng thái đơn hiện tại chưa đủ điều kiện để hiển thị mã QR soát vé.',
        actionLabel: 'Về trang chủ',
      };
  }
};

export default function TicketDetailPage() {
  const params = useParams();
  const orderId = params?.orderId as string;
  const { t, formatCurrency } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!orderId) return;

    const fetchTicket = async () => {
      try {
        const res = await fetch(apiUrl(`/booking/order/${orderId}`));
        if (!res.ok) {
          throw new Error('Không tìm thấy thông tin vé');
        }
        const result = await res.json();
        setData(result);
      } catch (err: any) {
        setError(err.message || 'Lỗi tải thông tin vé');
      } finally {
        setLoading(false);
      }
    };

    fetchTicket();
  }, [orderId]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0d18] text-white flex items-center justify-center pt-20">
        <div className="flex items-center gap-3">
          <Ticket className="w-6 h-6 animate-bounce text-yellow-400" />
          <span className="font-semibold text-lg">Đang tạo Vé Điện Tử...</span>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#0a0d18] text-white flex flex-col items-center justify-center p-4 pt-20">
        <h1 className="text-2xl font-bold mb-2 text-red-400">Không tìm thấy vé</h1>
        <p className="text-gray-400 mb-6">{error}</p>
        <Link href="/" className="px-6 py-2.5 bg-yellow-500 text-black font-bold rounded-lg hover:bg-yellow-400">
          Quay về Trang Chủ
        </Link>
      </div>
    );
  }

  const { order, movie, showtime, seats, orderItems = [] } = data;
  const isPaid = order?.status === ORDER_STATUS.COMPLETED;

  if (!isPaid) {
    const copy = getBlockedTicketCopy(order?.status);
    const canReturnToCheckout = [ORDER_STATUS.PENDING, ORDER_STATUS.PARTIALLY_PAID].includes(order?.status);
    const actionHref = canReturnToCheckout ? `/checkout?orderId=${orderId}` : '/';

    return (
      <div className="min-h-screen bg-[#0a0d18] text-white flex items-center justify-center px-4 pt-20">
        <div className="w-full max-w-md rounded-2xl border border-yellow-500/25 bg-[#12172b] p-6 text-center shadow-2xl">
          <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-yellow-500/30 bg-yellow-500/10 text-yellow-400">
            <AlertTriangle size={30} />
          </div>
          <p className="mb-2 text-xs font-bold uppercase tracking-[0.2em] text-yellow-400">
            {order?.status || 'UNKNOWN'}
          </p>
          <h1 className="mb-3 text-2xl font-black text-white">{copy.title}</h1>
          <p className="mb-6 text-sm leading-6 text-gray-400">{copy.message}</p>
          <div className="mb-6 rounded-xl border border-gray-800 bg-[#0a0d18]/70 p-4 text-left text-sm">
            <div className="flex justify-between gap-4">
              <span className="text-gray-500">Mã đơn</span>
              <span className="font-mono font-bold text-yellow-400">{order?.orderCode || orderId}</span>
            </div>
            <div className="mt-2 flex justify-between gap-4">
              <span className="text-gray-500">Tổng tiền</span>
              <span className="font-bold text-white">{formatCurrency(Number(order?.totalPrice || 0))}</span>
            </div>
          </div>
          <Link
            href={actionHref}
            className="inline-flex items-center justify-center rounded-xl bg-yellow-500 px-6 py-3 text-sm font-extrabold text-black transition-colors hover:bg-yellow-400"
          >
            {copy.actionLabel}
          </Link>
        </div>
      </div>
    );
  }

  const qrTicketUrl = `https://api.qrserver.com/v1/create-qr-code/?data=${encodeURIComponent(order.orderCode)}&size=250x250`;

  return (
    <div className="ticket-container min-h-screen bg-[#0a0d18] text-white pt-24 pb-16 px-4 flex flex-col items-center">
      
      {/* Style chuyên biệt cho máy in (Chỉ hiện cuống vé 1 trang duy nhất) */}
      <style jsx global>{`
        @media print {
          @page {
            size: portrait;
            margin: 8mm;
          }
          html, body {
            background: #ffffff !important;
            color: #000000 !important;
            height: auto !important;
            overflow: visible !important;
          }
          header, nav, footer, .no-print, [class*="HeaderNav"], [class*="fixed"], iframe {
            display: none !important;
          }
          .ticket-container {
            padding: 0 !important;
            margin: 0 !important;
            min-height: auto !important;
            background: transparent !important;
            display: block !important;
          }
          .ticket-card {
            border: 2px solid #000000 !important;
            box-shadow: none !important;
            background-color: #ffffff !important;
            color: #000000 !important;
            width: 100% !important;
            max-width: 420px !important;
            margin: 0 auto !important;
            page-break-inside: avoid !important;
            border-radius: 16px !important;
          }
          .ticket-card * {
            color: #000000 !important;
            border-color: #dddddd !important;
            background-color: transparent !important;
          }
          .ticket-card .qr-box {
            background: #ffffff !important;
            border: 1px solid #000000 !important;
          }
          .ticket-card img {
            border: 1px solid #cccccc !important;
          }
          .ticket-card .bg-yellow-500 {
            background-color: #000000 !important;
            color: #ffffff !important;
          }
        }
      `}</style>

      {/* Thông báo chúc mừng (Ẩn khi In) */}
      <div className="no-print text-center mb-8 animate-in fade-in slide-in-from-top-4 duration-500">
        <div className="w-16 h-16 rounded-full bg-green-500/20 text-green-400 border border-green-500/30 flex items-center justify-center mx-auto mb-3 shadow-[0_0_30px_rgba(34,197,94,0.3)]">
          <CheckCircle2 size={36} />
        </div>
        <h1 className="text-3xl font-black text-white uppercase tracking-tight">{t('tickets.successTitle')}</h1>
        <p className="text-gray-400 text-sm mt-1">{t('tickets.successSub')}</p>
      </div>

      {/* THIẾT KẾ VÉ ĐIỆN TỬ (DIGITAL TICKET CARD) */}
      <div className="ticket-card w-full max-w-md bg-[#12172b] border border-gray-800 rounded-3xl shadow-2xl overflow-hidden relative border-t-4 border-t-yellow-500">
        
        {/* Phần 1:Poster + Thông tin Phim */}
        <div className="p-6 pb-4 border-b border-dashed border-gray-800 relative">
          <div className="flex gap-4">
            <img 
              src={movie?.imagePosterUrl || '/images/fallback.jpg'} 
              alt={movie?.title} 
              className="w-24 h-36 object-cover rounded-xl shadow-md shrink-0 border border-gray-700" 
            />
            <div className="flex flex-col justify-between">
              <div>
                <span className="px-2 py-0.5 bg-orange-500 text-white text-[10px] font-extrabold rounded uppercase tracking-wider">
                  T{movie?.ageRestriction || '13'}
                </span>
                <h2 className="font-black text-xl text-white uppercase tracking-tight mt-1 line-clamp-2 leading-snug">
                  {movie?.title}
                </h2>
                <p className="text-xs text-gray-400 mt-1">{movie?.duration} {t('movies.duration')}</p>
              </div>

              <div className="inline-flex items-center gap-1.5 px-3 py-1 bg-green-500/10 text-green-400 border border-green-500/20 rounded-full text-xs font-bold w-fit">
                <CheckCircle2 size={13} />
                <span>{t('tickets.paidStatus')}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Phần 2: Chi tiết Suất chiếu, Rạp, Ghế */}
        <div className="p-6 space-y-4 text-sm border-b border-dashed border-gray-800 relative">
          
          <div className="grid grid-cols-2 gap-4 bg-[#0a0d18]/60 p-3.5 rounded-xl border border-gray-800">
            <div>
              <span className="text-xs text-gray-400 block font-semibold">{t('tickets.cinemaName')}</span>
              <span className="font-bold text-white text-sm">{showtime?.cinemaName}</span>
            </div>
            <div>
              <span className="text-xs text-gray-400 block font-semibold">{t('tickets.roomName')}</span>
              <span className="font-bold text-yellow-400 text-sm">{showtime?.roomName}</span>
            </div>
          </div>

          <div className="flex items-center justify-between text-gray-300">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-yellow-400 shrink-0" />
              <span>{new Date(showtime?.startTime).toLocaleDateString('vi-VN')}</span>
            </div>
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-yellow-400 shrink-0" />
              <span className="font-bold text-white">
                {new Date(showtime?.startTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
              </span>
            </div>
          </div>

          <div>
            <span className="text-xs text-gray-400 block mb-1 font-semibold">{t('tickets.seatPosition')}:</span>
            <div className="flex flex-wrap gap-1.5">
              {seats?.map((s: any, idx: number) => (
                <span key={`${s.id}-${idx}`} className="px-3 py-1 bg-yellow-500 text-black font-extrabold rounded-md text-xs shadow-sm">
                  {s.seatNumber}
                </span>
              ))}
            </div>
          </div>

          {orderItems.length > 0 && (
            <div className="pt-2 border-t border-gray-800/80">
              <span className="text-xs text-gray-400 block mb-2 font-semibold">Combo:</span>
              <div className="space-y-1.5">
                {orderItems.map((item: any) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 text-xs">
                    <span className="text-gray-300 line-clamp-1">{item.name} x{item.quantity}</span>
                    <span className="font-bold text-white">{formatCurrency(Number(item.lineTotal || 0))}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex justify-between items-center pt-2 border-t border-gray-800/80">
            <span className="text-xs text-gray-400">{t('tickets.totalPaid')}:</span>
            <span className="text-lg font-black text-yellow-400">{formatCurrency(Number(order.totalPrice || 0))}</span>
          </div>
        </div>

        {/* Phần 3: Mã QR Soát Vé Tại Quầy */}
        <div className="p-6 bg-[#0c101d] flex flex-col items-center justify-center text-center">
          <div className="qr-box bg-white p-3 rounded-2xl shadow-xl mb-3">
            <img src={qrTicketUrl} alt="Ticket QR Code" className="w-44 h-44 object-contain" />
          </div>
          <p className="font-mono text-base font-extrabold text-yellow-400 tracking-widest uppercase mb-1">
            {order.orderCode}
          </p>
          <p className="text-xs text-gray-400">{t('tickets.scanAtGate')}</p>
        </div>

      </div>

      {/* Nút thao tác bên dưới (Ẩn khi In) */}
      <div className="no-print flex items-center gap-4 mt-8">
        <Link 
          href="/" 
          className="flex items-center gap-2 px-6 py-3 bg-gray-800 hover:bg-gray-700 text-white font-bold rounded-xl transition-colors text-sm"
        >
          <Home size={18} />
          {t('tickets.backHome')}
        </Link>
        
        <button 
          onClick={() => window.print()} 
          className="flex items-center gap-2 px-6 py-3 bg-yellow-500 hover:bg-yellow-400 text-black font-extrabold rounded-xl transition-colors text-sm shadow-lg"
        >
          <Download size={18} />
          {t('tickets.printTicket')}
        </button>
      </div>

    </div>
  );
}
