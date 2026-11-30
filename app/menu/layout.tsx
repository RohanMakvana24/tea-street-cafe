import type { Metadata } from 'next';
import { Playfair_Display } from 'next/font/google';

const playfairDisplay = Playfair_Display({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  style: ['normal', 'italic'],
  variable: '--font-editorial-serif',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Menu — TeaStreet Café | Rajkot',
  description:
    'Browse the complete TeaStreet Café menu book — freshly brewed Masala Chai, artisan coffees, Gujarati snacks, wood-fired pizzas, craft burgers, sandwiches, and pastas.',
  openGraph: {
    title: 'Menu — TeaStreet Café',
    description:
      'Explore the full TeaStreet Café menu book featuring Tea & Coffee, Pizza & Snacks, and Burgers & More.',
    type: 'website',
  },
};

export default function MenuLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${playfairDisplay.variable} min-h-screen bg-white text-[#241812] selection:bg-[#1B3B2B]/15 selection:text-[#1B3B2B]`}
    >
      {children}
    </div>
  );
}
