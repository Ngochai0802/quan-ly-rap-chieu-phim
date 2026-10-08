'use client';

import React, { useEffect, useState, useRef } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { ShieldCheck, Clock, CheckCircle2, Copy, AlertCircle, ArrowLeft, RefreshCw, QrCode } from 'lucide-react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';
import { apiUrl } from '@/lib/api';
import { ORDER_STATUS } from '@/lib/status';

export default function CheckoutPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const orderId = searchParams.get('orderId');
  const { t, formatCurrency } = useLanguage();

  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [timeLeft, setTimeLeft] = useState(300); // 5 phút (300s)

  const pollingRef = useRef<NodeJS.Timeout | null>(null);

  // 1. Fetch Order Details & Start Countdown
  useEffect(() => {
    if (!orderId) {
      setError('Thiếu mã đơn hàng orderId');
      setLoading(false);
      return;
    }

    const fetchOrder = async () => {
      try {
        const res = await fetch(apiUrl(`/booking/order/${orderId}`));
        const result = await res.json();
        if (!res.ok) {
          throw new Error(result.message || 'Không tìm thấy thông tin đơn hàng');
        }
        setData(result);

        if (result.order?.status === ORDER_STATUS.COMPLETED) {
          window.location.href = `/tickets/${orderId}`;
        }
      } catch (err: any) {
        setError(err.message || 'Có lỗi xảy ra khi tải đơn hàng');
      } finally {
        setLoading(false);
      }
    };

    fetchOrder();

    // Đồng hồ 5 phút đếm ngược
    const timer = setInterval(() => {
      setTimeLeft(prev => {
        if (prev <= 1) {
          clearInterval(timer);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [orderId, router]);

  // 2. Smart Polling (Tự động ngắt khi COMPLETED hoặc Hết Giờ)
  useEffect(() => {
    if (!orderId) return;

    pollingRef.current = setInterval(async () => {
      try {
        const res = await fetch(apiUrl(`/booking/check-payment-status/${orderId}`));
        if (res.ok) {
          const statusData = await res.json();
          const status = statusData.status || statusData.order?.status;
          if (status === ORDER_STATUS.COMPLETED) {
            // Ngắt Polling ngay lập tức
            if (pollingRef.current) clearInterval(pollingRef.current);
            window.location.href = `/tickets/${orderId}`;
          }
        }
      } catch (e) {
        console.error('Lỗi nhịp polling:', e);
      }
    }, 2000); // Polling 2s/lần mượt mà

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [orderId]);

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#0a0d18] text-white flex items-center justify-center pt-20">
        <div className="flex items-center gap-3">
          <RefreshCw className="w-6 h-6 animate-spin text-yellow-400" />
          <span className="font-semibold text-lg">Đang tạo mã VietQR thanh toán...</span>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#0a0d18] text-white flex flex-col items-center justify-center p-4 pt-20">
        <AlertCircle className="w-16 h-16 text-red-500 mb-4" />
        <h1 className="text-2xl font-bold mb-2">Đã có lỗi xảy ra</h1>
        <p className="text-gray-400 mb-6">{error || 'Không tìm thấy đơn hàng'}</p>
        <Link href="/" className="px-6 py-2.5 bg-yellow-500 text-black font-bold rounded-lg hover:bg-yellow-400 transition-colors">
          Quay về Trang Chủ
        </Link>
      </div>
    );
  }

  const { order, bankConfig, movie, showtime, seats, orderItems = [] } = data;
  const qrUrl = `https://img.vietqr.io/image/${bankConfig.bankId}-${bankConfig.bankAccountNo}-compact2.png?amount=${order.totalPrice}&addInfo=${encodeURIComponent(order.orderCode)}&accountName=${encodeURIComponent(bankConfig.bankAccountName)}`;

  return (
    <div className="min-h-screen bg-[#0a0d18] text-white pt-24 pb-16 px-4">
      <div className="container mx-auto max-w-4xl">
        
        {/* Header Back Link & Clock */}
        <div className="flex items-center justify-between mb-8 pb-4 border-b border-gray-800">
          <button onClick={() => router.back()} className="flex items-center gap-2 text-gray-400 hover:text-white transition-colors text-sm font-semibold">
            <ArrowLeft size={18} />
             Quay lại
          </button>
          
          <div className="flex items-center gap-2 bg-red-500/10 border border-red-500/30 px-4 py-1.5 rounded-full text-red-400 text-sm font-bold animate-pulse">
            <Clock size={16} />
            <span>Thời gian giữ vé: {formatTime(timeLeft)}</span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          
          {/* Cột Trái: Khung VietQR Ngân Hàng Thật */}
          <div className="lg:col-span-7 bg-[#12172b] border border-gray-800 rounded-2xl p-6 shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 right-0 w-32 h-32 bg-yellow-500/5 rounded-full blur-3xl pointer-events-none" />
            
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-yellow-500/20 text-yellow-400 flex items-center justify-center font-bold">
                  <QrCode size={18} />
                </div>
                <div>
                  <h2 className="font-bold text-lg leading-tight">{t('checkout.vietqrTitle')}</h2>
                  <p className="text-xs text-gray-400">{t('checkout.scanSub')}</p>
                </div>
              </div>

              <span className="text-xs px-2.5 py-1 rounded bg-green-500/20 text-green-400 border border-green-500/30 font-bold flex items-center gap-1">
                <ShieldCheck size={14} /> An toàn
              </span>
            </div>

            {/* Khung Mã QR */}
            <div className="bg-white p-4 rounded-xl flex flex-col items-center justify-center mb-6 shadow-inner mx-auto max-w-[280px]">
              <img 
                src={qrUrl} 
                alt="VietQR Code" 
                className="w-full h-auto aspect-square object-contain rounded"
              />
              <p className="text-[11px] text-gray-600 font-semibold mt-2 text-center">
                Quét bằng MBBank, VCB, Techcombank, MoMo...
              </p>
            </div>

            {/* Chi tiết tài khoản nhận */}
            <div className="space-y-3 bg-[#0a0d18]/60 p-4 rounded-xl border border-gray-800/80 text-sm">
              <div className="flex justify-between items-center">
                <span className="text-gray-400">{t('checkout.bankName')}:</span>
                <span className="font-bold text-yellow-400">
                  {bankConfig.bankId === 'MB' ? 'MBBank (Ngân hàng Quân Đội)' : bankConfig.bankId}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-400">{t('checkout.accountName')}:</span>
                <span className="font-bold uppercase tracking-wider">{bankConfig.bankAccountName}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-gray-400">{t('checkout.accountNo')}:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-white">{bankConfig.bankAccountNo}</span>
                  <button onClick={() => copyToClipboard(bankConfig.bankAccountNo)} className="text-gray-400 hover:text-yellow-400 transition">
                    <Copy size={14} />
                  </button>
                </div>
              </div>
              <div className="flex justify-between items-center pt-2 border-t border-gray-800">
                <span className="text-gray-400">{t('checkout.transferContent')}:</span>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-yellow-400">{order.orderCode}</span>
                  <button onClick={() => copyToClipboard(order.orderCode)} className="text-gray-400 hover:text-yellow-400 transition">
                    <Copy size={14} />
                  </button>
                </div>
              </div>
            </div>

            {/* Khung Thông Báo Tự Động Bắt Tín Hiệu Tiền Về (Bắt buộc tiền về thật mới mở vé) */}
            <div className="mt-6 pt-4 border-t border-gray-800/80 flex flex-col items-center justify-center p-4 bg-yellow-500/5 rounded-xl border border-yellow-500/20 text-center">
              <div className="flex items-center gap-2 text-sm text-yellow-400 font-bold mb-1 animate-pulse">
                <RefreshCw size={16} className="animate-spin text-yellow-400" />
                <span>{t('checkout.waitingPayment')}</span>
              </div>
              <p className="text-xs text-gray-400">
                {t('checkout.autoRedirectNote')}
              </p>
            </div>
          </div>

          {/* Cột Phải: Tóm Tắt Đơn Hàng */}
          <div className="lg:col-span-5 bg-[#12172b] border border-gray-800 rounded-2xl p-6 shadow-xl">
            <h3 className="font-bold text-base uppercase tracking-wider text-yellow-400 mb-4 pb-2 border-b border-gray-800">
              {t('checkout.orderSummary')}
            </h3>

            {movie && (
              <div className="flex gap-4 mb-4 pb-4 border-b border-gray-800/80">
                <img 
                  src={movie.imagePosterUrl || '/images/fallback.jpg'} 
                  alt={movie.title} 
                  className="w-16 h-24 object-cover rounded-lg shadow shrink-0 border border-gray-700" 
                />
                <div>
                  <h4 className="font-bold text-white text-base uppercase line-clamp-2">{movie.title}</h4>
                  <p className="text-xs text-gray-400 mt-1 font-medium">{movie.duration} {t('movies.duration')} | T{movie.ageRestriction || '13'}</p>
                </div>
              </div>
            )}

            {showtime && (
              <div className="space-y-2 text-sm text-gray-300 mb-4 pb-4 border-b border-gray-800/80">
                <div className="flex justify-between">
                  <span className="text-gray-400">{t('checkout.cinema')}:</span>
                  <span className="font-semibold text-white">{showtime.cinemaName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">{t('checkout.room')}:</span>
                  <span className="font-semibold text-white">{showtime.roomName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gray-400">{t('checkout.showtime')}:</span>
                  <span className="font-semibold text-yellow-400">
                    {new Date(showtime.startTime).toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })} - {new Date(showtime.startTime).toLocaleDateString('vi-VN')}
                  </span>
                </div>
              </div>
            )}

            <div className="mb-6">
              <span className="text-xs text-gray-400 block mb-2 font-semibold uppercase">{t('checkout.seats')}:</span>
              <div className="flex flex-wrap gap-1.5">
                {seats?.map((s: any, idx: number) => (
                  <span key={`${s.id}-${idx}`} className="px-2.5 py-1 bg-yellow-500/10 text-yellow-400 border border-yellow-500/30 rounded font-mono text-xs font-bold">
                    {s.seatNumber} ({s.seatType})
                  </span>
                ))}
              </div>
            </div>

            {orderItems.length > 0 && (
              <div className="mb-6 pb-4 border-b border-gray-800/80">
                <span className="text-xs text-gray-400 block mb-2 font-semibold uppercase">Combo đã chọn:</span>
                <div className="space-y-2">
                  {orderItems.map((item: any) => (
                    <div key={item.id} className="flex items-center justify-between gap-4 text-sm">
                      <span className="text-gray-300 line-clamp-1">{item.name} x{item.quantity}</span>
                      <span className="font-bold text-white">{formatCurrency(Number(item.lineTotal || 0))}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-4 border-t border-gray-800 flex items-center justify-between">
              <span className="text-sm font-semibold text-gray-300">{t('checkout.totalPayment')}:</span>
              <span className="text-2xl font-black text-yellow-400 tracking-tight">
                {formatCurrency(Number(order.totalPrice || 0))}
              </span>
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}
