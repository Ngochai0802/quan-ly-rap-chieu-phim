"use client";

import { useState } from 'react';
import SeatMap from './SeatMap';
import ComboSelector from './ComboSelector';
import BookingFooter from './BookingFooter';

export default function BookingManager({ 
  showtimeId, 
  basePrice, 
  priceSettings, 
  startTime 
}: { 
  showtimeId: string, 
  basePrice: number, 
  priceSettings: any[], 
  startTime: string 
}) {
  const [selectedSeats, setSelectedSeats] = useState<any[]>([]);
  const [selectedCombos, setSelectedCombos] = useState<any[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);

  // Tính tổng tiền Ghế (đã bao gồm phụ thu tính toán cục bộ)
  const seatsTotal = selectedSeats.reduce((total, seat) => total + seat.finalPrice, 0);
  
  // Tính tổng tiền Bắp Nước
  const combosTotal = selectedCombos.reduce((total, combo) => total + (combo.price * combo.quantity), 0);

  const totalPrice = seatsTotal + combosTotal;

  return (
    <>
      <SeatMap 
        showtimeId={showtimeId} 
        basePrice={basePrice} 
        priceSettings={priceSettings} 
        startTime={startTime}
        selectedSeats={selectedSeats}
        setSelectedSeats={setSelectedSeats}
        refreshKey={refreshKey}
      />

      <div className="mt-12">
        <h2 className="text-2xl font-bold mb-6 border-b border-gray-800 pb-2">Bắp Nước & Combo</h2>
        <ComboSelector 
          selectedCombos={selectedCombos}
          setSelectedCombos={setSelectedCombos}
        />
      </div>

      <BookingFooter 
        showtimeId={showtimeId}
        selectedSeats={selectedSeats}
        selectedCombos={selectedCombos}
        totalPrice={totalPrice}
        onRefreshSeats={() => {
          setRefreshKey(prev => prev + 1);
          setSelectedSeats([]);
        }}
      />
    </>
  );
}
