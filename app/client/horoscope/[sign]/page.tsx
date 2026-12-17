import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

import { HoroscopeDetail } from '@/components/horoscope-app/horoscope-detail';
import { isAppSign, isHoroscopeTab, signLabel } from '@/lib/horoscope-app/signs';

type Props = {
  params: Promise<{ sign: string }>;
  searchParams: Promise<{ type?: string | string[] }>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { sign } = await params;
  return { title: isAppSign(sign) ? `${signLabel(sign)} Horoscope` : 'Horoscope' };
}

/** `/client/horoscope/aries?type=week` (type defaults to today). */
export default async function ClientHoroscopeSignPage({ params, searchParams }: Props) {
  const { sign } = await params;
  if (!isAppSign(sign)) notFound();
  const { type } = await searchParams;
  const t = Array.isArray(type) ? type[0] : type;
  return <HoroscopeDetail initialSign={sign} initialType={isHoroscopeTab(t) ? t : 'today'} />;
}
