import { useState, useEffect } from 'react';
import { Plus, Minus, Popcorn } from 'lucide-react';
import { apiUrl } from '@/lib/api';

interface ComboSelectorProps {
  selectedCombos: any[];
  setSelectedCombos: (combos: any[]) => void;
}

export default function ComboSelector({ selectedCombos, setSelectedCombos }: ComboSelectorProps) {
  const [concessions, setConcessions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchConcessions = async () => {
      try {
        const res = await fetch(apiUrl('/concessions'));
        if (res.ok) {
          const data = await res.json();
          setConcessions(data);
        }
      } catch (error) {
        console.error('Lỗi khi tải bắp nước:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchConcessions();
  }, []);

  const handleUpdateQuantity = (item: any, change: number) => {
    const existing = selectedCombos.find(c => c.id === item.id);
    let newQuantity = (existing?.quantity || 0) + change;
    
    if (newQuantity < 0) newQuantity = 0;

    if (newQuantity === 0) {
      setSelectedCombos(selectedCombos.filter(c => c.id !== item.id));
    } else {
      if (existing) {
        setSelectedCombos(selectedCombos.map(c => c.id === item.id ? { ...c, quantity: newQuantity } : c));
      } else {
        setSelectedCombos([...selectedCombos, { ...item, quantity: newQuantity }]);
      }
    }
  };

  const getQuantity = (id: string) => {
    const item = selectedCombos.find(c => c.id === id);
    return item ? item.quantity : 0;
  };

  if (loading) {
    return <div className="animate-pulse flex gap-4 overflow-x-auto"><div className="w-64 h-32 bg-gray-800 rounded-xl shrink-0"></div><div className="w-64 h-32 bg-gray-800 rounded-xl shrink-0"></div></div>;
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {concessions.map((item) => (
        <div key={item.id} className="bg-gray-900 border border-gray-800 rounded-xl p-4 flex gap-4 hover:border-yellow-500/50 transition-colors">
          <div className="w-24 h-24 bg-gray-800 rounded-lg flex items-center justify-center shrink-0 overflow-hidden">
            {item.imageUrl ? (
              <img src={item.imageUrl} alt={item.name} className="w-full h-full object-cover" />
            ) : (
              <Popcorn size={32} className="text-gray-500" />
            )}
          </div>
          <div className="flex flex-col justify-between flex-1">
            <div>
              <h3 className="font-bold text-gray-200 line-clamp-2 leading-tight mb-1">{item.name}</h3>
              <p className="text-yellow-400 font-bold">{Number(item.price).toLocaleString()}đ</p>
            </div>
            
            <div className="flex items-center gap-3 mt-2">
              <button 
                onClick={() => handleUpdateQuantity(item, -1)}
                disabled={getQuantity(item.id) === 0}
                className="w-8 h-8 flex items-center justify-center bg-gray-800 rounded hover:bg-gray-700 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Minus size={16} />
              </button>
              <span className="font-bold w-4 text-center">{getQuantity(item.id)}</span>
              <button 
                onClick={() => handleUpdateQuantity(item, 1)}
                className="w-8 h-8 flex items-center justify-center bg-gray-800 text-yellow-400 rounded hover:bg-gray-700"
              >
                <Plus size={16} />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
