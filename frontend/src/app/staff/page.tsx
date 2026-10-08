"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import {
  AlertTriangle,
  Calendar,
  CalendarDays,
  CheckCircle2,
  CircleUserRound,
  Copy,
  FileText,
  LogIn,
  Minus,
  Popcorn,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  ReceiptText,
  Search,
  Ticket,
  Trash2,
} from "lucide-react";
import { apiUrl } from "@/lib/api";

type StaffContext = {
  staff: { id: string; fullName: string; email: string; roles: string[] };
  cinema: { id: string; name: string; address: string; city: string };
};

type StaffShowtime = {
  id: string;
  startTime: string;
  endTime: string;
  basePrice: number;
  roomId: string;
  roomName: string;
};

type StaffMovie = {
  id: string;
  title: string;
  posterUrl: string;
  ageRating: string;
  duration: number;
  showtimes: StaffShowtime[];
};

type StaffShowtimesResponse = {
  date: string;
  cinema: StaffContext["cinema"];
  movies: StaffMovie[];
};

type ShowtimeSeat = {
  id: string;
  status: number;
  seat: {
    id: string;
    row: string;
    number: number;
    type: string;
  };
};

type PricedSeat = {
  seatId: string;
  seatName: string;
  seatType: string;
  finalPrice: number;
};

type Concession = {
  id: string;
  name: string;
  description?: string | null;
  price: number | string;
  imageUrl?: string | null;
};

type SelectedCombo = Concession & {
  quantity: number;
};

type PaymentMethod = "CASH" | "TRANSFER";
type StaffTab = "sell" | "scan" | "orders";

type CounterOrderResult = {
  order: {
    id: string;
    orderCode: string;
    totalPrice: number;
    status: string;
    paymentMethod: PaymentMethod;
  };
  bankConfig?: {
    bankId: string;
    bankAccountNo: string;
    bankAccountName: string;
  };
  movie?: { id: string; title: string };
  showtime?: { id: string; startTime: string; roomName: string };
  seats?: { id: string; seatNumber: string; seatType: string; price: number }[];
  orderItems?: {
    concessionId: string;
    name?: string;
    quantity: number;
    priceAtPurchase: number;
    lineTotal: number;
  }[];
};

type ScanTicketResult = {
  message: string;
  scannedAt: string;
  order: {
    id: string;
    orderCode: string;
    totalPrice: number;
    status: string;
  };
  movie: {
    id: string;
    title: string;
    posterUrl?: string | null;
    ageRestriction?: string | null;
    duration?: number | null;
  };
  showtime: {
    id: string;
    startTime: string;
    roomName: string;
    cinemaName: string;
  };
  seats: { id: string; seatNumber: string; seatType: string; price: number }[];
  orderItems: {
    concessionId: string;
    name: string;
    quantity: number;
    priceAtPurchase: number;
    lineTotal: number;
  }[];
};

const formatTime = (value: string) =>
  new Intl.DateTimeFormat("vi-VN", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(value));

const formatDate = (value: Date) =>
  new Intl.DateTimeFormat("vi-VN", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(value);

const formatCurrency = (value: number) =>
  new Intl.NumberFormat("vi-VN", { style: "currency", currency: "VND" }).format(value);

export default function StaffPage() {
  const router = useRouter();
  const pollingRef = useRef<NodeJS.Timeout | null>(null);
  const [context, setContext] = useState<StaffContext | null>(null);
  const [movies, setMovies] = useState<StaffMovie[]>([]);
  const [selectedMovieId, setSelectedMovieId] = useState("");
  const [selectedShowtimeId, setSelectedShowtimeId] = useState("");
  const [loading, setLoading] = useState(true);
  const [showtimesLoading, setShowtimesLoading] = useState(false);
  const [seatsLoading, setSeatsLoading] = useState(false);
  const [seats, setSeats] = useState<ShowtimeSeat[]>([]);
  const [selectedSeatIds, setSelectedSeatIds] = useState<string[]>([]);
  const [pricedSeats, setPricedSeats] = useState<PricedSeat[]>([]);
  const [concessions, setConcessions] = useState<Concession[]>([]);
  const [selectedCombos, setSelectedCombos] = useState<SelectedCombo[]>([]);
  const [activeTab, setActiveTab] = useState<StaffTab>("sell");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>("CASH");
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderMessage, setOrderMessage] = useState("");
  const [pendingTransferOrder, setPendingTransferOrder] = useState<CounterOrderResult | null>(null);
  const [completedCounterOrder, setCompletedCounterOrder] = useState<CounterOrderResult | null>(null);
  const [scanCode, setScanCode] = useState("");
  const [scanLoading, setScanLoading] = useState(false);
  const [scanMessage, setScanMessage] = useState("");
  const [scanResult, setScanResult] = useState<ScanTicketResult | null>(null);
  const [scanSuccess, setScanSuccess] = useState(false);
  const [error, setError] = useState("");

  const selectedMovie = useMemo(
    () => movies.find((movie) => movie.id === selectedMovieId) || movies[0],
    [movies, selectedMovieId],
  );
  const selectedShowtime = useMemo(
    () => selectedMovie?.showtimes.find((showtime) => showtime.id === selectedShowtimeId) || selectedMovie?.showtimes[0],
    [selectedMovie, selectedShowtimeId],
  );

  useEffect(() => {
    const token = localStorage.getItem("accessToken");
    if (!token) {
      router.push(`/login?returnUrl=${encodeURIComponent("/staff")}`);
      return;
    }

    const fetchStaffData = async () => {
      try {
        const profileRes = await fetch(apiUrl("/staff/me"), {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (profileRes.status === 401) {
          localStorage.removeItem("accessToken");
          router.push(`/login?returnUrl=${encodeURIComponent("/staff")}`);
          return;
        }

        const profileData = await profileRes.json();
        if (!profileRes.ok) {
          setError(profileData.message || "Tài khoản không có quyền vào khu vực nhân viên.");
          return;
        }

        setContext(profileData);
        setShowtimesLoading(true);

        const showtimesRes = await fetch(apiUrl("/staff/showtimes"), {
          headers: { Authorization: `Bearer ${token}` },
        });
        const showtimesData: StaffShowtimesResponse = await showtimesRes.json();

        if (!showtimesRes.ok) {
          setError((showtimesData as any).message || "Không thể tải suất chiếu của rạp.");
          return;
        }

        setMovies(showtimesData.movies || []);
        const firstMovie = showtimesData.movies?.[0];
        if (firstMovie) {
          setSelectedMovieId(firstMovie.id);
          setSelectedShowtimeId(firstMovie.showtimes[0]?.id || "");
        }

        try {
          const concessionsRes = await fetch(apiUrl("/concessions"));
          const concessionsData = await concessionsRes.json();
          if (concessionsRes.ok) {
            setConcessions(concessionsData || []);
          }
        } catch {
          setConcessions([]);
        }
      } catch {
        setError("Không thể kết nối khu vực nhân viên. Vui lòng kiểm tra backend và cơ sở dữ liệu.");
      } finally {
        setLoading(false);
        setShowtimesLoading(false);
      }
    };

    fetchStaffData();
  }, [router]);

  useEffect(() => {
    if (!selectedShowtimeId) {
      setSeats([]);
      setSelectedSeatIds([]);
      setPricedSeats([]);
      return;
    }

    const fetchSeats = async () => {
      setSeatsLoading(true);
      setSelectedSeatIds([]);
      setPricedSeats([]);
      try {
        const res = await fetch(apiUrl(`/showtimes/${selectedShowtimeId}/seats`));
        const data = await res.json();
        if (!res.ok) {
          setError(data.message || "Không thể tải sơ đồ ghế.");
          return;
        }
        setSeats(data || []);
      } catch {
        setError("Không thể tải sơ đồ ghế. Vui lòng kiểm tra backend.");
      } finally {
        setSeatsLoading(false);
      }
    };

    fetchSeats();
  }, [selectedShowtimeId]);

  useEffect(() => {
    if (!selectedShowtimeId || selectedSeatIds.length === 0) {
      setPricedSeats([]);
      return;
    }

    const selectedSeatRecords = seats.filter((showtimeSeat) => selectedSeatIds.includes(showtimeSeat.id));
    const seatIds = selectedSeatRecords.map((showtimeSeat) => showtimeSeat.seat.id);

    const calculateSelectedSeats = async () => {
      try {
        const res = await fetch(apiUrl(`/showtimes/${selectedShowtimeId}/pricing`), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ seatIds }),
        });
        const data = await res.json();
        if (res.ok) {
          setPricedSeats(data.ticketDetails || []);
        }
      } catch {
        setPricedSeats([]);
      }
    };

    calculateSelectedSeats();
  }, [selectedShowtimeId, selectedSeatIds, seats]);

  const seatRows = useMemo(() => {
    return seats.reduce((rows, showtimeSeat) => {
      const row = showtimeSeat.seat.row;
      if (!rows[row]) rows[row] = [];
      rows[row].push(showtimeSeat);
      rows[row].sort((a, b) => a.seat.number - b.seat.number);
      return rows;
    }, {} as Record<string, ShowtimeSeat[]>);
  }, [seats]);

  const selectedSeats = useMemo(() => {
    return selectedSeatIds
      .map((showtimeSeatId) => {
        const showtimeSeat = seats.find((seat) => seat.id === showtimeSeatId);
        if (!showtimeSeat) return null;
        const pricedSeat = pricedSeats.find((seat) => seat.seatId === showtimeSeat.seat.id);
        return {
          id: showtimeSeat.id,
          seatId: showtimeSeat.seat.id,
          label: `${showtimeSeat.seat.row}${showtimeSeat.seat.number}`,
          type: showtimeSeat.seat.type,
          price: pricedSeat?.finalPrice ?? selectedShowtime?.basePrice ?? 0,
        };
      })
      .filter(Boolean) as Array<{ id: string; seatId: string; label: string; type: string; price: number }>;
  }, [pricedSeats, seats, selectedSeatIds, selectedShowtime?.basePrice]);

  const previewSeatTotal = selectedSeats.reduce((sum, seat) => sum + seat.price, 0);
  const combosTotal = selectedCombos.reduce(
    (sum, combo) => sum + Number(combo.price) * combo.quantity,
    0,
  );
  const orderTotal = previewSeatTotal + combosTotal;
  const transferQrUrl = pendingTransferOrder?.bankConfig
    ? `https://img.vietqr.io/image/${pendingTransferOrder.bankConfig.bankId}-${pendingTransferOrder.bankConfig.bankAccountNo}-compact2.png?amount=${pendingTransferOrder.order.totalPrice}&addInfo=${encodeURIComponent(pendingTransferOrder.order.orderCode)}&accountName=${encodeURIComponent(pendingTransferOrder.bankConfig.bankAccountName)}`
    : "";
  const tabButtonClass = (tab: StaffTab) =>
    `flex h-full items-center gap-2 rounded-md border px-8 text-base font-bold transition ${
      activeTab === tab
        ? "border-yellow-400/70 bg-yellow-400/10 text-yellow-400"
        : "border-transparent bg-white/[0.04] text-gray-300 hover:border-white/15"
    }`;

  const toggleSeat = (showtimeSeat: ShowtimeSeat) => {
    if (showtimeSeat.status !== 0) return;

    setSelectedSeatIds((current) =>
      current.includes(showtimeSeat.id)
        ? current.filter((seatId) => seatId !== showtimeSeat.id)
        : [...current, showtimeSeat.id],
    );
  };

  const updateComboQuantity = (combo: Concession, delta: number) => {
    setSelectedCombos((current) => {
      const existing = current.find((item) => item.id === combo.id);
      const nextQuantity = Math.max(0, (existing?.quantity || 0) + delta);

      if (nextQuantity === 0) {
        return current.filter((item) => item.id !== combo.id);
      }

      if (existing) {
        return current.map((item) =>
          item.id === combo.id ? { ...item, quantity: nextQuantity } : item,
        );
      }

      return [...current, { ...combo, quantity: nextQuantity }];
    });
  };

  const getComboQuantity = (comboId: string) =>
    selectedCombos.find((combo) => combo.id === comboId)?.quantity || 0;

  const clearCart = () => {
    setSelectedSeatIds([]);
    setSelectedCombos([]);
    setOrderMessage("");
    setPendingTransferOrder(null);
    setCompletedCounterOrder(null);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
  };

  const printTicket = () => {
    window.print();
  };

  const scanTicket = async () => {
    const token = localStorage.getItem("accessToken");
    if (!token) {
      router.push(`/login?returnUrl=${encodeURIComponent("/staff")}`);
      return;
    }

    const code = scanCode.trim();
    if (!code) {
      setScanSuccess(false);
      setScanResult(null);
      setScanMessage("Vui lòng nhập hoặc quét mã vé.");
      return;
    }

    setScanLoading(true);
    setScanMessage("");
    setScanResult(null);

    try {
      const res = await fetch(apiUrl("/staff/tickets/scan"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();

      if (!res.ok) {
        setScanSuccess(false);
        setScanMessage(data.message || "Không thể soát vé này.");
        return;
      }

      setScanSuccess(true);
      setScanResult(data);
      setScanMessage(data.message || "Vé hợp lệ.");
      setScanCode("");
    } catch {
      setScanSuccess(false);
      setScanMessage("Không thể kết nối backend để soát vé.");
    } finally {
      setScanLoading(false);
    }
  };

  const reloadSeats = useCallback(async () => {
    if (!selectedShowtimeId) return;

    setSeatsLoading(true);
    try {
      const res = await fetch(apiUrl(`/showtimes/${selectedShowtimeId}/seats`));
      const data = await res.json();
      if (res.ok) {
        setSeats(data || []);
      }
    } finally {
      setSeatsLoading(false);
    }
  }, [selectedShowtimeId]);

  const submitCounterOrder = async () => {
    const token = localStorage.getItem("accessToken");
    if (!token) {
      router.push(`/login?returnUrl=${encodeURIComponent("/staff")}`);
      return;
    }

    if (!selectedShowtimeId || selectedSeatIds.length === 0) {
      setOrderMessage("Vui lòng chọn suất chiếu và ít nhất 1 ghế trước khi thanh toán.");
      return;
    }

    setSubmittingOrder(true);
    setOrderMessage("");

    try {
      const res = await fetch(apiUrl("/staff/orders"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          showtimeId: selectedShowtimeId,
          showtimeSeatIds: selectedSeatIds,
          comboItems: selectedCombos.map((combo) => ({
            concessionId: combo.id,
            quantity: combo.quantity,
          })),
          paymentMethod,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setOrderMessage(data.message || "Không thể xác nhận thanh toán tại quầy.");
        return;
      }

      if (data.order?.paymentMethod === "TRANSFER" && data.order?.status === "PENDING") {
        setPendingTransferOrder(data);
        setCompletedCounterOrder(null);
        setOrderMessage(`Đã tạo mã chuyển khoản cho đơn ${data.order.orderCode}.`);
        setSelectedSeatIds([]);
        setSelectedCombos([]);
        await reloadSeats();
        return;
      }

      setPendingTransferOrder(null);
      setCompletedCounterOrder(data);
      setOrderMessage(`Đã bán vé thành công. Mã đơn: ${data.order?.orderCode || ""}`);
      setSelectedSeatIds([]);
      setSelectedCombos([]);
      await reloadSeats();
    } catch {
      setOrderMessage("Không thể kết nối backend để xác nhận thanh toán.");
    } finally {
      setSubmittingOrder(false);
    }
  };

  useEffect(() => {
    if (!pendingTransferOrder?.order.id) return;

    pollingRef.current = setInterval(async () => {
      try {
        const res = await fetch(apiUrl(`/booking/check-payment-status/${pendingTransferOrder.order.id}`));
        if (!res.ok) return;

        const data = await res.json();
        const status = data.status || data.order?.status;
        if (status === "COMPLETED") {
          if (pollingRef.current) clearInterval(pollingRef.current);
          setCompletedCounterOrder({
            ...pendingTransferOrder,
            order: {
              ...pendingTransferOrder.order,
              status: "COMPLETED",
            },
          });
          setOrderMessage(`Khách đã chuyển khoản thành công. Mã đơn: ${pendingTransferOrder.order.orderCode}`);
          setPendingTransferOrder(null);
          await reloadSeats();
        }
      } catch {
        // Giữ polling chạy để bắt lại khi backend hoặc SePay phản hồi.
      }
    }, 2000);

    return () => {
      if (pollingRef.current) clearInterval(pollingRef.current);
    };
  }, [pendingTransferOrder, reloadSeats]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07111f]">
        <div className="h-12 w-12 animate-spin rounded-full border-4 border-yellow-400 border-t-transparent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#07111f] px-4 text-white">
        <div className="max-w-xl text-center">
          <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full border border-yellow-500/40 bg-yellow-500/10">
            <AlertTriangle className="h-8 w-8 text-yellow-400" />
          </div>
          <h1 className="mb-3 text-2xl font-black uppercase">Không thể vào quầy nhân viên</h1>
          <p className="mb-6 text-sm leading-6 text-gray-400">{error}</p>
          <Link href="/" className="inline-flex items-center gap-2 rounded-md bg-yellow-400 px-5 py-3 text-sm font-bold text-black transition hover:bg-yellow-300">
            <LogIn className="h-4 w-4" />
            Về trang chủ
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen overflow-hidden bg-[#07111f] text-white">
      <header className="flex h-[88px] items-center gap-6 border-b border-white/10 bg-[#081421] px-6">
        <Link href="/" className="flex min-w-[320px] items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-md bg-yellow-400 text-xl font-black text-black">H</div>
          <div className="text-3xl font-black uppercase tracking-wide text-yellow-400">HAIBAO CINEMA</div>
        </Link>

        <nav className="flex h-14 items-center gap-3">
          <button onClick={() => setActiveTab("sell")} className={tabButtonClass("sell")}>
            <Ticket className="h-5 w-5" />
            Bán vé
          </button>
          <button onClick={() => setActiveTab("scan")} className={tabButtonClass("scan")}>
            <QrCode className="h-5 w-5" />
            Soát vé
          </button>
          <button onClick={() => setActiveTab("orders")} className={tabButtonClass("orders")}>
            <FileText className="h-5 w-5" />
            Đơn trong ngày
          </button>
        </nav>

        <div className="ml-auto flex min-w-0 items-center gap-5">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              setActiveTab("scan");
              scanTicket();
            }}
            className="flex h-12 w-[360px] items-center gap-3 rounded-md border border-white/15 bg-black/20 px-4 text-gray-400"
          >
            <QrCode className="h-5 w-5 shrink-0" />
            <input
              value={scanCode}
              onChange={(event) => setScanCode(event.target.value)}
              className="min-w-0 flex-1 bg-transparent text-sm text-white outline-none placeholder:text-gray-500"
              placeholder="Nhập mã QR / Tìm kiếm vé"
            />
            <button type="submit" title="Soát vé">
              <Search className="h-5 w-5 shrink-0" />
            </button>
          </form>
          <div className="flex items-center gap-2 text-sm text-gray-200">
            <Calendar className="h-5 w-5 text-yellow-400" />
            {formatDate(new Date())}
          </div>
          <div className="h-10 w-px bg-white/15" />
          <div className="flex items-center gap-3 text-right">
            <CircleUserRound className="h-8 w-8 text-white" />
            <div>
              <div className="font-bold leading-5">{context?.staff.fullName}</div>
              <div className="text-xs text-gray-400">{context?.cinema.name}</div>
            </div>
          </div>
        </div>
      </header>

      <main className="grid h-[calc(100vh-88px)] grid-cols-[410px_minmax(560px,1fr)_410px] gap-1 overflow-hidden p-3">
        {activeTab === "scan" ? (
          <>
            <aside className="flex min-h-0 flex-col rounded-md border border-white/10 bg-[#101b2b] p-6">
              <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-md bg-yellow-400/10 text-yellow-400">
                <QrCode className="h-7 w-7" />
              </div>
              <h2 className="text-2xl font-black text-yellow-400">Soát vé</h2>
              <p className="mt-3 text-sm leading-6 text-gray-400">
                Máy quét QR ngoài đời sẽ nhập mã vé giống bàn phím. Nhân viên chỉ cần đặt con trỏ vào ô mã, quét hoặc nhập tay mã đơn rồi nhấn Enter.
              </p>

              <div className="mt-8 space-y-3 text-sm text-gray-300">
                <div className="rounded-md border border-white/10 bg-black/20 p-4">
                  Kiểm tra đơn đã thanh toán thành công.
                </div>
                <div className="rounded-md border border-white/10 bg-black/20 p-4">
                  Chặn vé không thuộc rạp {context?.cinema.name}.
                </div>
                <div className="rounded-md border border-white/10 bg-black/20 p-4">
                  Chặn vé đã được soát trước đó.
                </div>
              </div>
            </aside>

            <section className="flex min-h-0 flex-col rounded-md border border-white/10 bg-[#0d1828] p-8">
              <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center">
                <div className="mb-8 text-center">
                  <div className="mx-auto mb-5 flex h-20 w-20 items-center justify-center rounded-md border border-yellow-400/40 bg-yellow-400/10 text-yellow-400">
                    <QrCode className="h-10 w-10" />
                  </div>
                  <h1 className="text-4xl font-black uppercase">Quét mã vé</h1>
                  <p className="mt-3 text-sm text-gray-400">Nhập mã đơn in trên vé hoặc quét QR bằng máy scan.</p>
                </div>

                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    scanTicket();
                  }}
                  className="rounded-md border border-white/10 bg-black/20 p-5"
                >
                  <label className="mb-3 block text-sm font-bold text-gray-300">Mã QR / Mã đặt vé</label>
                  <div className="flex gap-3">
                    <input
                      value={scanCode}
                      onChange={(event) => setScanCode(event.target.value)}
                      autoFocus
                      className="h-14 min-w-0 flex-1 rounded-md border border-white/15 bg-white/[0.04] px-4 font-mono text-lg font-bold text-white outline-none transition placeholder:text-gray-600 focus:border-yellow-400"
                      placeholder="VD: POS654588177"
                    />
                    <button
                      type="submit"
                      disabled={scanLoading}
                      className="h-14 rounded-md bg-yellow-400 px-7 text-base font-black text-black transition hover:bg-yellow-300 disabled:cursor-not-allowed disabled:bg-gray-600 disabled:text-gray-300"
                    >
                      {scanLoading ? "Đang kiểm..." : "Kiểm tra"}
                    </button>
                  </div>
                </form>

                {scanMessage && (
                  <div className={`mt-5 rounded-md border px-5 py-4 text-sm font-bold ${
                    scanSuccess
                      ? "border-green-400/30 bg-green-400/10 text-green-300"
                      : "border-red-400/30 bg-red-400/10 text-red-300"
                  }`}>
                    {scanMessage}
                  </div>
                )}
              </div>
            </section>

            <aside className="min-h-0 overflow-y-auto rounded-md border border-white/10 bg-[#101b2b] p-5">
              <h2 className="mb-5 text-xl font-black text-yellow-400">Kết quả soát vé</h2>
              {scanResult ? (
                <div className="space-y-5">
                  <div className="rounded-md border border-green-400/30 bg-green-400/10 p-4">
                    <div className="flex items-center gap-3 text-green-300">
                      <CheckCircle2 className="h-7 w-7" />
                      <div>
                        <div className="font-black">Vé hợp lệ</div>
                        <div className="text-xs text-green-200/80">
                          {new Date(scanResult.scannedAt).toLocaleString("vi-VN")}
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-md border border-white/10 bg-black/20 p-4">
                    <div className="mb-3 text-xs font-bold uppercase text-gray-500">Mã đơn</div>
                    <div className="font-mono text-xl font-black text-yellow-400">{scanResult.order.orderCode}</div>
                  </div>

                  <div className="rounded-md border border-white/10 bg-black/20 p-4">
                    <div className="flex gap-3">
                      <div className="h-24 w-16 shrink-0 overflow-hidden rounded bg-gray-800">
                        {scanResult.movie.posterUrl ? (
                          <img src={scanResult.movie.posterUrl} alt={scanResult.movie.title} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-gray-500">
                            <Ticket className="h-6 w-6" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0">
                        <h3 className="line-clamp-2 font-black">{scanResult.movie.title}</h3>
                        <p className="mt-2 text-sm text-gray-400">{scanResult.showtime.cinemaName}</p>
                        <p className="text-sm text-gray-400">{scanResult.showtime.roomName}</p>
                        <p className="mt-2 text-sm font-bold text-yellow-400">
                          {formatTime(scanResult.showtime.startTime)} {formatDate(new Date(scanResult.showtime.startTime))}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-md border border-white/10 bg-black/20 p-4">
                    <div className="mb-3 text-sm font-bold text-gray-300">Ghế</div>
                    <div className="flex flex-wrap gap-2">
                      {scanResult.seats.map((seat) => (
                        <span key={seat.id} className="rounded-md bg-blue-500 px-3 py-1.5 text-sm font-black text-white">
                          {seat.seatNumber}
                        </span>
                      ))}
                    </div>
                  </div>

                  {scanResult.orderItems.length > 0 && (
                    <div className="rounded-md border border-white/10 bg-black/20 p-4">
                      <div className="mb-3 text-sm font-bold text-gray-300">Combo</div>
                      <div className="space-y-2">
                        {scanResult.orderItems.map((item) => (
                          <div key={item.concessionId} className="flex justify-between gap-3 text-sm">
                            <span className="text-gray-300">{item.name} x{item.quantity}</span>
                            <span className="font-bold text-yellow-400">{formatCurrency(item.lineTotal)}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-md border border-dashed border-white/15 p-5 text-sm leading-6 text-gray-400">
                  Kết quả vé sẽ hiện ở đây sau khi nhân viên quét hoặc nhập mã.
                </div>
              )}
            </aside>
          </>
        ) : activeTab === "orders" ? (
          <section className="col-span-3 flex min-h-0 items-center justify-center rounded-md border border-white/10 bg-[#0d1828] p-8 text-center">
            <div>
              <FileText className="mx-auto mb-4 h-14 w-14 text-yellow-400" />
              <h1 className="text-3xl font-black uppercase">Đơn trong ngày</h1>
              <p className="mt-3 text-sm text-gray-400">Phần này sẽ làm sau tab soát vé.</p>
            </div>
          </section>
        ) : (
          <>
        <aside className="flex min-h-0 flex-col rounded-md border border-white/10 bg-[#101b2b]">
          <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
            <h2 className="text-xl font-black text-yellow-400">Suất chiếu hôm nay</h2>
            <button className="flex h-10 w-10 items-center justify-center rounded-md bg-white/5 text-gray-300">
              <CalendarDays className="h-5 w-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-4">
            {showtimesLoading && <p className="text-sm text-gray-400">Đang tải suất chiếu...</p>}
            {!showtimesLoading && movies.length === 0 && (
              <div className="rounded-md border border-dashed border-white/15 p-5 text-sm leading-6 text-gray-400">
                Hôm nay rạp {context?.cinema.name} chưa có suất chiếu.
              </div>
            )}

            <div className="space-y-3">
              {movies.map((movie) => {
                const isSelectedMovie = selectedMovie?.id === movie.id;
                return (
                  <article key={movie.id} className={`rounded-md border p-3 transition ${isSelectedMovie ? "border-yellow-400 bg-yellow-400/5" : "border-white/10 bg-black/15"}`}>
                    <div className="flex gap-3">
                      <div className="h-28 w-20 shrink-0 overflow-hidden rounded bg-gray-800">
                        {movie.posterUrl ? (
                          <img src={movie.posterUrl} alt={movie.title} className="h-full w-full object-cover" />
                        ) : (
                          <div className="flex h-full items-center justify-center text-gray-500">
                            <Ticket className="h-8 w-8" />
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h3 className="line-clamp-2 text-lg font-bold leading-6">{movie.title}</h3>
                        <div className="mt-2 flex items-center gap-2 text-xs">
                          <span className="rounded bg-blue-500/20 px-2 py-1 font-bold text-blue-300">2D</span>
                          <span className="rounded bg-red-500/20 px-2 py-1 font-bold text-red-300">{movie.ageRating}</span>
                          <span className="text-gray-400">{movie.duration} phút</span>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {movie.showtimes.map((showtime) => {
                            const isSelectedShowtime = selectedShowtime?.id === showtime.id;
                            return (
                              <button
                                key={showtime.id}
                                onClick={() => {
                                  setSelectedMovieId(movie.id);
                                  setSelectedShowtimeId(showtime.id);
                                  setSelectedSeatIds([]);
                                }}
                                className={`rounded border px-3 py-1.5 text-sm font-semibold transition ${
                                  isSelectedShowtime ? "border-yellow-400 bg-yellow-400 text-black" : "border-white/15 bg-white/5 text-gray-300 hover:border-yellow-400/60"
                                }`}
                              >
                                {formatTime(showtime.startTime)}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </aside>

        <section className="flex min-h-0 flex-col rounded-md border border-white/10 bg-[#0d1828]">
          <div className="flex h-16 items-center justify-between border-b border-white/10 px-6">
            <h2 className="text-xl font-black text-yellow-400">Sơ đồ ghế</h2>
            <div className="flex items-center gap-5 text-sm text-gray-300">
              <span className="flex items-center gap-2"><span className="h-4 w-7 rounded bg-gray-500" /> Thường</span>
              <span className="flex items-center gap-2"><span className="h-4 w-7 rounded bg-yellow-600" /> VIP</span>
              <span className="flex items-center gap-2"><span className="h-4 w-7 rounded bg-purple-600" /> Sweetbox</span>
              <span className="flex items-center gap-2"><span className="h-4 w-7 rounded bg-red-600" /> Đã bán</span>
              <span className="flex items-center gap-2"><span className="h-4 w-7 rounded bg-blue-500" /> Đang chọn</span>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col px-7 py-5">
            <div className="mb-8 text-center">
              <div className="mx-auto mb-3 h-1 w-[82%] rounded-full bg-gradient-to-r from-transparent via-gray-300 to-transparent" />
              <span className="text-2xl font-bold text-gray-300">Màn hình</span>
            </div>

            <div className="mx-auto grid w-full max-w-[760px] flex-1 content-start gap-4 overflow-x-auto pb-3">
              {seatsLoading && (
                <div className="rounded-md border border-dashed border-white/15 p-8 text-center text-sm text-gray-400">
                  Đang tải sơ đồ ghế...
                </div>
              )}

              {!seatsLoading && selectedShowtime && seats.length === 0 && (
                <div className="rounded-md border border-dashed border-white/15 p-8 text-center text-sm text-gray-400">
                  Suất chiếu này chưa có dữ liệu ghế.
                </div>
              )}

              {!seatsLoading && !selectedShowtime && (
                <div className="rounded-md border border-dashed border-white/15 p-8 text-center text-sm text-gray-400">
                  Chọn một suất chiếu ở cột trái để xem sơ đồ ghế.
                </div>
              )}

              {!seatsLoading && Object.entries(seatRows).map(([row, rowSeats]) => (
                <div
                  key={row}
                  className="grid items-center gap-3"
                  style={{ gridTemplateColumns: `26px repeat(${rowSeats.length}, 36px)` }}
                >
                  <span className="text-lg font-bold text-gray-300">{row}</span>
                  {rowSeats.map((showtimeSeat) => {
                    const selected = selectedSeatIds.includes(showtimeSeat.id);
                    const sold = showtimeSeat.status === 2;
                    const locked = showtimeSeat.status === 1;
                    const broken = showtimeSeat.status === 3;
                    const vip = showtimeSeat.seat.type === "VIP";
                    const sweetbox = showtimeSeat.seat.type === "Sweetbox";
                    const unavailable = sold || locked || broken;

                    return (
                      <button
                        key={showtimeSeat.id}
                        onClick={() => toggleSeat(showtimeSeat)}
                        disabled={unavailable}
                        title={`${showtimeSeat.seat.row}${showtimeSeat.seat.number} - ${showtimeSeat.seat.type}`}
                        className={`h-9 rounded-md text-sm font-bold shadow-inner transition ${
                          selected
                            ? "bg-blue-500 text-white ring-2 ring-blue-200"
                            : sold
                              ? "cursor-not-allowed bg-red-600 text-white opacity-80"
                              : locked
                                ? "cursor-not-allowed bg-orange-500 text-white opacity-80"
                                : broken
                                  ? "cursor-not-allowed bg-zinc-700 text-zinc-400 opacity-80"
                                  : sweetbox
                                    ? "bg-purple-600 text-white hover:scale-105"
                                    : vip
                                      ? "bg-yellow-700 text-white hover:scale-105"
                                      : "bg-gray-500 text-white hover:scale-105"
                        }`}
                      >
                        {showtimeSeat.seat.number}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>

            <div className="mt-auto rounded-md border border-white/10 bg-black/20 px-5 py-4 text-sm text-gray-300">
              {selectedShowtime ? (
                <>
                  <span>{selectedShowtime.roomName}</span>
                  <span className="mx-3 text-gray-600">|</span>
                  <span>Ghế thường: {formatCurrency(selectedShowtime.basePrice)}</span>
                  <span className="mx-3 text-gray-600">|</span>
                  <span>Ghế VIP: sẽ lấy theo bảng phụ thu ở bước chọn ghế</span>
                </>
              ) : (
                <span>Chọn một suất chiếu ở cột trái để xem sơ đồ ghế.</span>
              )}
            </div>
          </div>
        </section>

        <aside className="flex min-h-0 flex-col rounded-md border border-white/10 bg-[#101b2b]">
          <div className="flex h-16 items-center justify-between border-b border-white/10 px-5">
            <h2 className="text-xl font-black text-yellow-400">Giỏ hàng</h2>
            <button
              onClick={clearCart}
              className="flex h-10 w-10 items-center justify-center rounded-md bg-white/5 text-gray-300 transition hover:bg-white/10"
              title="Xóa giỏ hàng"
            >
              <Trash2 className="h-5 w-5" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pb-5">
            <div className="border-b border-white/10 p-5">
              {selectedMovie && selectedShowtime ? (
                <div className="flex gap-4">
                  <div className="h-32 w-24 shrink-0 overflow-hidden rounded bg-gray-800">
                    {selectedMovie.posterUrl ? (
                      <img src={selectedMovie.posterUrl} alt={selectedMovie.title} className="h-full w-full object-cover" />
                    ) : (
                      <div className="flex h-full items-center justify-center text-gray-500">
                        <Ticket className="h-8 w-8" />
                      </div>
                    )}
                  </div>
                  <div>
                    <h3 className="line-clamp-2 text-lg font-bold leading-6">{selectedMovie.title}</h3>
                    <p className="mt-3 text-sm text-gray-400">
                      {selectedShowtime.roomName}
                      <span className="mx-2 text-gray-600">|</span>
                      {formatTime(selectedShowtime.startTime)}
                    </p>
                    <span className="mt-3 inline-flex rounded bg-blue-500/20 px-2 py-1 text-xs font-bold text-blue-300">2D</span>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-400">Chưa chọn suất chiếu.</p>
              )}
            </div>

            <div className="border-b border-white/10 p-5">
              <div className="mb-4 flex items-center justify-between">
                <h3 className="text-lg font-bold">Ghế đã chọn</h3>
                <span className="text-sm text-gray-400">{selectedSeats.length} ghế</span>
              </div>
              {selectedSeats.length > 0 ? (
                <div className="space-y-2">
                  {selectedSeats.map((seat) => (
                    <div key={seat.id} className="flex items-center justify-between gap-3 rounded-md bg-white/[0.04] px-3 py-2">
                      <div className="flex items-center gap-2">
                        <span className="rounded-md bg-blue-500 px-3 py-1.5 text-sm font-bold text-white">{seat.label}</span>
                        <span className="text-sm text-gray-400">{seat.type}</span>
                      </div>
                      <span className="font-bold text-yellow-400">{formatCurrency(seat.price)}</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-400">Chưa chọn ghế.</p>
              )}
            </div>

            <div className="border-b border-white/10 p-5">
              <h3 className="mb-4 text-lg font-bold">Combo bắp nước</h3>
              {concessions.length > 0 ? (
                <div className="space-y-3">
                  {concessions.map((combo) => {
                    const quantity = getComboQuantity(combo.id);
                    return (
                      <div key={combo.id} className="grid grid-cols-[44px_1fr_auto] items-center gap-3">
                        <div className="h-11 w-11 overflow-hidden rounded-md bg-white/5">
                          {combo.imageUrl ? (
                            <img src={combo.imageUrl} alt={combo.name} className="h-full w-full object-cover" />
                          ) : (
                            <div className="flex h-full items-center justify-center text-yellow-400">
                              <Popcorn className="h-5 w-5" />
                            </div>
                          )}
                        </div>

                        <div className="min-w-0">
                          <div className="truncate text-sm font-semibold text-white">{combo.name}</div>
                          <div className="truncate text-xs text-gray-500">{combo.description || "Combo rạp"}</div>
                        </div>

                        <div className="flex items-center gap-3">
                          <div className="flex h-9 items-center overflow-hidden rounded-md border border-white/10">
                            <button
                              onClick={() => updateComboQuantity(combo, -1)}
                              className="flex h-full w-9 items-center justify-center text-gray-300 transition hover:bg-white/10"
                              disabled={quantity === 0}
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="w-8 text-center text-sm font-bold text-yellow-400">{quantity}</span>
                            <button
                              onClick={() => updateComboQuantity(combo, 1)}
                              className="flex h-full w-9 items-center justify-center text-gray-300 transition hover:bg-white/10"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                          <span className="w-24 text-right text-sm font-bold text-yellow-400">
                            {formatCurrency(Number(combo.price) * quantity)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="rounded-md border border-dashed border-white/15 p-4 text-sm text-gray-400">
                  Chưa có combo đang bán.
                </div>
              )}
            </div>
            <div className="border-t border-white/10 p-5">
            <div className="space-y-3 text-sm">
              <div className="flex justify-between text-gray-300">
                <span>Tạm tính</span>
                <span>{formatCurrency(orderTotal)}</span>
              </div>
              <div className="flex justify-between text-green-400">
                <span>Giảm giá</span>
                <span>0đ</span>
              </div>
              <div className="border-t border-dashed border-white/20 pt-4">
                <div className="flex items-end justify-between">
                  <span className="text-lg font-bold">Tổng thanh toán</span>
                  <span className="text-3xl font-black text-yellow-400">{formatCurrency(orderTotal)}</span>
                </div>
              </div>
            </div>

            {pendingTransferOrder && pendingTransferOrder.bankConfig && (
              <div className="mt-5 rounded-md border border-yellow-400/30 bg-yellow-400/5 p-4">
                <div className="mb-3 flex items-center gap-2 text-sm font-bold text-yellow-400">
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  Chờ khách chuyển khoản
                </div>

                <div className="grid grid-cols-[116px_1fr] gap-4">
                  <div className="rounded-md bg-white p-2">
                    <img src={transferQrUrl} alt="VietQR tại quầy" className="h-24 w-24 object-contain" />
                  </div>

                  <div className="min-w-0 space-y-2 text-xs text-gray-300">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-gray-500">Số tiền</span>
                      <span className="font-bold text-yellow-400">{formatCurrency(pendingTransferOrder.order.totalPrice)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-gray-500">STK</span>
                      <button
                        onClick={() => copyToClipboard(pendingTransferOrder.bankConfig!.bankAccountNo)}
                        className="flex min-w-0 items-center gap-1 font-mono font-bold text-white"
                        title="Copy số tài khoản"
                      >
                        <span className="truncate">{pendingTransferOrder.bankConfig.bankAccountNo}</span>
                        <Copy className="h-3.5 w-3.5 shrink-0 text-yellow-400" />
                      </button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-gray-500">Nội dung</span>
                      <button
                        onClick={() => copyToClipboard(pendingTransferOrder.order.orderCode)}
                        className="flex min-w-0 items-center gap-1 font-mono font-bold text-white"
                        title="Copy nội dung chuyển khoản"
                      >
                        <span className="truncate">{pendingTransferOrder.order.orderCode}</span>
                        <Copy className="h-3.5 w-3.5 shrink-0 text-yellow-400" />
                      </button>
                    </div>
                  </div>
                </div>

                <p className="mt-3 text-xs leading-5 text-gray-400">
                  Hệ thống đang tự kiểm tra SePay. Khi tiền về, đơn mới hoàn tất và ghế chuyển sang đã bán.
                </p>
              </div>
            )}

            <div className="mt-6 grid grid-cols-2 gap-3">
              <button
                onClick={() => setPaymentMethod("CASH")}
                className={`flex h-16 items-center justify-center gap-2 rounded-md border text-lg font-bold transition ${
                  paymentMethod === "CASH"
                    ? "border-yellow-400 bg-yellow-400/10 text-yellow-400"
                    : "border-white/15 bg-white/[0.03] text-gray-200 hover:border-white/30"
                }`}
              >
                <Ticket className="h-6 w-6" />
                Tiền mặt
              </button>
              <button
                onClick={() => setPaymentMethod("TRANSFER")}
                className={`flex h-16 items-center justify-center gap-2 rounded-md border text-lg font-bold transition ${
                  paymentMethod === "TRANSFER"
                    ? "border-yellow-400 bg-yellow-400/10 text-yellow-400"
                    : "border-white/15 bg-white/[0.03] text-gray-200 hover:border-white/30"
                }`}
              >
                <Minus className="h-6 w-6" />
                Chuyển khoản
              </button>
            </div>

            {orderMessage && (
              <div className="mt-4 rounded-md border border-white/10 bg-black/20 px-4 py-3 text-sm text-gray-200">
                {orderMessage}
              </div>
            )}

            {completedCounterOrder && (
              <div className="staff-print-ticket mt-4 rounded-md border border-green-400/30 bg-green-400/5 p-4">
                <style jsx global>{`
                  @media print {
                    body * {
                      visibility: hidden;
                    }

                    .staff-print-ticket,
                    .staff-print-ticket * {
                      visibility: visible;
                    }

                    .staff-print-ticket {
                      position: fixed;
                      left: 0;
                      top: 0;
                      width: 80mm;
                      border: 0 !important;
                      background: white !important;
                      color: black !important;
                      padding: 12px !important;
                      box-shadow: none !important;
                    }

                    .staff-print-hide {
                      display: none !important;
                    }
                  }
                `}</style>

                <div className="mb-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-bold text-green-400">
                    <ReceiptText className="h-4 w-4" />
                    Vé đã thanh toán
                  </div>
                  <button
                    onClick={printTicket}
                    className="staff-print-hide flex h-9 items-center gap-2 rounded-md bg-yellow-400 px-3 text-xs font-black text-black transition hover:bg-yellow-300"
                  >
                    <Printer className="h-4 w-4" />
                    In vé
                  </button>
                </div>

                <div className="rounded-md bg-white p-4 text-black">
                  <div className="text-center">
                    <div className="text-lg font-black">HAIBAO CINEMA</div>
                    <div className="text-xs font-semibold text-gray-500">{context?.cinema.name}</div>
                  </div>

                  <div className="my-4 flex justify-center">
                    <QRCodeSVG value={completedCounterOrder.order.orderCode} size={116} />
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="flex justify-between gap-3">
                      <span className="text-gray-500">Mã đơn</span>
                      <span className="font-mono font-black">{completedCounterOrder.order.orderCode}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-gray-500">Phim</span>
                      <span className="max-w-[190px] text-right font-bold">{completedCounterOrder.movie?.title}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-gray-500">Phòng</span>
                      <span className="font-bold">{completedCounterOrder.showtime?.roomName}</span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-gray-500">Suất</span>
                      <span className="font-bold">
                        {completedCounterOrder.showtime?.startTime
                          ? `${formatTime(completedCounterOrder.showtime.startTime)} ${formatDate(new Date(completedCounterOrder.showtime.startTime))}`
                          : ""}
                      </span>
                    </div>
                    <div className="flex justify-between gap-3">
                      <span className="text-gray-500">Ghế</span>
                      <span className="font-bold">
                        {completedCounterOrder.seats?.map((seat) => seat.seatNumber).join(", ")}
                      </span>
                    </div>

                    {Boolean(completedCounterOrder.orderItems?.length) && (
                      <div className="border-t border-dashed border-gray-300 pt-2">
                        <div className="mb-1 font-bold">Combo</div>
                        {completedCounterOrder.orderItems?.map((item) => (
                          <div key={item.concessionId} className="flex justify-between gap-3">
                            <span>{item.name} x{item.quantity}</span>
                            <span className="font-bold">{formatCurrency(item.lineTotal)}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="border-t border-dashed border-gray-300 pt-2">
                      <div className="flex justify-between gap-3">
                        <span className="font-bold">Thanh toán</span>
                        <span className="font-black">{completedCounterOrder.order.paymentMethod === "CASH" ? "Tiền mặt" : "Chuyển khoản"}</span>
                      </div>
                      <div className="mt-1 flex justify-between gap-3 text-base">
                        <span className="font-black">Tổng</span>
                        <span className="font-black">{formatCurrency(completedCounterOrder.order.totalPrice)}</span>
                      </div>
                    </div>
                  </div>

                  <p className="mt-4 text-center text-[10px] font-semibold text-gray-500">
                    Vui lòng xuất trình mã QR khi vào phòng chiếu
                  </p>
                </div>

                <button
                  onClick={clearCart}
                  className="staff-print-hide mt-3 h-10 w-full rounded-md border border-white/10 bg-white/[0.04] text-sm font-bold text-gray-200 transition hover:bg-white/10"
                >
                  Tạo đơn mới
                </button>
              </div>
            )}

            <button
              onClick={submitCounterOrder}
              disabled={submittingOrder || selectedSeatIds.length === 0}
              className="mt-4 h-16 w-full rounded-md bg-yellow-400 text-xl font-black text-black transition hover:bg-yellow-300 disabled:cursor-not-allowed disabled:bg-gray-600 disabled:text-gray-300"
            >
              {submittingOrder ? "Đang xác nhận..." : "Xác nhận thanh toán"}
            </button>
            </div>
          </div>
        </aside>
          </>
        )}
      </main>
    </div>
  );
}
