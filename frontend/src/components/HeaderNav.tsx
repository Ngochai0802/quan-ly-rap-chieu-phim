'use client';

import React from 'react';
import Link from 'next/link';
import { useLanguage } from '@/context/LanguageContext';

export default function HeaderNav() {
  const { t } = useLanguage();

  return (
    <nav className="hidden lg:flex items-center gap-5 xl:gap-8 font-semibold text-[14px] xl:text-[15px] whitespace-nowrap shrink-0">
      <Link href="/cinemas" className="hover:text-[var(--color-secondary)] transition-colors whitespace-nowrap">
        {t('nav.selectCinema')}
      </Link>
      <Link href="/showtimes" className="hover:text-[var(--color-secondary)] transition-colors whitespace-nowrap">
        {t('nav.showtimes')}
      </Link>
      <Link href="/promotions" className="hover:text-[var(--color-secondary)] transition-colors whitespace-nowrap">
        {t('nav.promotions')}
      </Link>
      <Link href="/entertainment" className="hover:text-[var(--color-secondary)] transition-colors whitespace-nowrap">
        {t('nav.entertainment')}
      </Link>
      <Link href="/about" className="hover:text-[var(--color-secondary)] transition-colors whitespace-nowrap">
        {t('nav.about')}
      </Link>
    </nav>
  );
}
