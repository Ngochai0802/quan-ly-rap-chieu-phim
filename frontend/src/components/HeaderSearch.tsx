"use client";

import { useState } from "react";
import { Search } from "lucide-react";
import { useRouter } from "next/navigation";
import { useLanguage } from "@/context/LanguageContext";

export default function HeaderSearch() {
  const { t } = useLanguage();
  const [keyword, setKeyword] = useState("");
  const router = useRouter();

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (keyword.trim()) {
      router.push(`/movies?search=${encodeURIComponent(keyword.trim())}`);
      setKeyword("");
    }
  };

  return (
    <form onSubmit={handleSearch} className="relative hidden md:block shrink-0">
      <input 
        type="text" 
        value={keyword}
        onChange={(e) => setKeyword(e.target.value)}
        placeholder={t('nav.searchPlaceholder')} 
        className="bg-white/10 border border-white/20 rounded-full py-2 pl-4 pr-10 text-sm focus:outline-none focus:border-[var(--color-secondary)] transition-colors text-white placeholder-white/50 w-44 lg:w-56 shrink-0"
      />
      <button type="submit" className="absolute right-3 top-2.5 hover:text-white transition-colors">
        <Search className="w-4 h-4 text-white/50 hover:text-white" />
      </button>
    </form>
  );
}
