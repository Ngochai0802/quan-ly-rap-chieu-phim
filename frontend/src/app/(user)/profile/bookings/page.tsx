"use client";

import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { format } from "date-fns";
import { vi } from "date-fns/locale";
import { Calendar, Clock, MapPin, Film, Ticket, Popcorn } from "lucide-react";
import Image from "next/image";
import { apiUrl } from "@/lib/api";
import { ORDER_STATUS } from "@/lib/status";

export default function BookingsPage() {
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchBookings = async () => {
      const token = localStorage.getItem("accessToken");
      if (!token) return;

      try {
        const res = await fetch(apiUrl("/users/me/bookings"), {
          headers: { Authorization: `Bearer ${token}` },
        });
        
        if (res.ok) {
          const data = await res.json();
          setBookings(data);
        }
      } catch (error) {
        console.error("Failed to fetch bookings", error);
      } finally {
        setLoading(false);
      }
    };

    fetchBookings();
  }, []);

  if (loading) {
    return <div className="text-gray-400 animate-pulse">Đang tải lịch sử giao dịch...</div>;
  }

  if (bookings.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center py-10">
        <div className="w-20 h-20 bg-gray-800 rounded-full flex items-center justify-center mb-6">
          <Ticket className="w-10 h-10 text-gray-500" />
        </div>
        <h2 className="text-2xl font-bold text-white mb-2 uppercase tracking-wider">Chưa có giao dịch nào</h2>
        <p className="text-gray-400 max-w-md">
          Bạn chưa mua vé nào. Hãy chọn một bộ phim hay và đặt vé ngay để trải nghiệm tại rạp!
        </p>
      </div>
    );
  }

  return (
    <div>
      <h2 className="text-2xl font-bold text-white mb-6 uppercase tracking-wider flex items-center gap-2">
        <Ticket className="w-6 h-6 text-[var(--color-secondary)]" />
        Lịch sử mua vé
      </h2>
      
      <div className="space-y-6">
        {bookings.map((booking) => {
          // Lấy thông tin từ Order object đã được backend populate
          const showtime = booking.showtime || booking.tickets?.[0]?.showtimeSeat?.showtime;
          const movie = booking.movie || showtime?.movie;
          const cinema = booking.cinema || showtime?.room?.cinema;
          const seats = booking.seatsStr || booking.tickets?.map((t: any) => {
            const seat = t.showtimeSeat?.seat;
            return seat ? `${seat.row}${seat.number}` : "";
          }).filter(Boolean).join(", ");
          const orderItems = booking.orderItems || [];
          
          return (
            <div 
              key={booking.id} 
              className="bg-[#0b1021] border border-gray-700 rounded-xl overflow-hidden flex flex-col md:flex-row shadow-lg relative group"
            >
              {/* Cạnh răng cưa (Ticket Notch) ảo */}
              <div className="hidden md:block absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-[#1a1f3c] rounded-full border-r border-gray-700"></div>
              <div className="hidden md:block absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 bg-[#1a1f3c] rounded-full border-l border-gray-700"></div>

              {/* Phần thông tin phim */}
              <div className="p-6 flex-1 border-b md:border-b-0 md:border-r border-gray-700 border-dashed relative">
                <div className="flex gap-4">
                  {/* Poster Thumbnail */}
                  <div className="w-24 h-36 relative rounded-lg overflow-hidden shrink-0 bg-gray-800">
                    {movie?.imagePosterUrl ? (
                      <Image 
                        src={movie.imagePosterUrl} 
                        alt={movie.title} 
                        fill 
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex items-center justify-center h-full">
                        <Film className="text-gray-600" />
                      </div>
                    )}
                  </div>

                  {/* Chi tiết */}
                  <div className="flex-1 space-y-3">
                    <h3 className="text-xl font-bold text-white uppercase">{movie?.title || "Phim Đã Đặt Vé"}</h3>
                    
                    <div className="grid grid-cols-2 gap-y-2 text-sm">
                      <div className="flex items-center gap-2 text-gray-400">
                        <MapPin className="w-4 h-4 text-[var(--color-secondary)]" />
                        <span>{cinema?.name || "Rạp CGV / HaiBao"}</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-400">
                        <Film className="w-4 h-4 text-[var(--color-secondary)]" />
                        <span>Phòng: <strong className="text-white">{showtime?.room?.name || "IMAX P.1"}</strong></span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-400">
                        <Calendar className="w-4 h-4 text-[var(--color-secondary)]" />
                        <span>{showtime?.startTime ? format(new Date(showtime.startTime), "dd/MM/yyyy", { locale: vi }) : "Hôm nay"}</span>
                      </div>
                      <div className="flex items-center gap-2 text-gray-400">
                        <Clock className="w-4 h-4 text-[var(--color-secondary)]" />
                        <span className="font-bold text-white">{showtime?.startTime ? format(new Date(showtime.startTime), "HH:mm") : "Suất chiếu"}</span>
                      </div>
                    </div>

                    <div className="mt-4 pt-4 border-t border-gray-800 flex justify-between items-end">
                      <div>
                        <span className="text-xs text-gray-500 block mb-1">Ghế ngồi</span>
                        <span className="text-lg font-bold text-[var(--color-secondary)]">{seats || "Ghế đã chọn"}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-xs text-gray-500 block mb-1">Tổng tiền</span>
                        <span className="text-lg font-bold text-white">
                          {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(booking.totalPrice)}
                        </span>
                      </div>
                    </div>

                    {orderItems.length > 0 && (
                      <div className="pt-3 border-t border-gray-800">
                        <div className="flex items-center gap-2 text-xs text-gray-500 mb-2 uppercase font-semibold">
                          <Popcorn className="w-4 h-4 text-[var(--color-secondary)]" />
                          Combo đã mua
                        </div>
                        <div className="space-y-1.5">
                          {orderItems.map((item: any) => (
                            <div key={item.id} className="flex items-center justify-between gap-4 text-sm">
                              <span className="text-gray-300 line-clamp-1">
                                {item.name || item.concession?.name || "Combo"} x{item.quantity}
                              </span>
                              <span className="text-white font-semibold">
                                {new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(Number(item.lineTotal || Number(item.priceAtPurchase || 0) * Number(item.quantity || 0)))}
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Phần QR Code */}
              <div className="p-6 md:w-64 flex flex-col items-center justify-center bg-gray-900/50">
                <div className="bg-white p-3 rounded-lg shadow-sm mb-3">
                  {/* Mã QR được vẽ động hoàn toàn bằng SVG tại máy khách */}
                  <QRCodeSVG 
                    value={booking.orderCode || "UNKNOWN"} 
                    size={120}
                    bgColor={"#ffffff"}
                    fgColor={"#000000"}
                    level={"Q"}
                  />
                </div>
                <span className="text-xs text-gray-500 uppercase tracking-widest font-mono">MÃ ĐẶT VÉ</span>
                <span className="text-sm font-bold text-white tracking-widest mt-1">{booking.orderCode}</span>
                
                <div className={`mt-4 px-3 py-1 text-xs font-bold uppercase rounded-full ${
                  booking.status === ORDER_STATUS.COMPLETED ? 'bg-green-900/50 text-green-400 border border-green-500/50' : 
                  'bg-yellow-900/50 text-yellow-400 border border-yellow-500/50'
                }`}>
                  {booking.status === ORDER_STATUS.COMPLETED ? 'ĐÃ THANH TOÁN' : booking.status}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
