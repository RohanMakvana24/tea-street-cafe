import type { Metadata } from 'next';
import { Outfit, Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-outfit',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'TeaStreet Café — Interactive 3D Open-Air Café',
  description:
    'Step inside TeaStreet Café through an interactive 3D night courtyard featuring artisan tea & coffee, wood-fired pizza, and gourmet bites.',
  openGraph: {
    title: 'TeaStreet Café — Interactive 3D Open-Air Café',
    description:
      'Step inside TeaStreet Café through an interactive 3D night courtyard featuring artisan tea & coffee, wood-fired pizza, and gourmet bites.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'TeaStreet Café — Interactive 3D Open-Air Café',
    description:
      'Step inside TeaStreet Café through an interactive 3D night courtyard featuring artisan tea & coffee, wood-fired pizza, and gourmet bites.',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${outfit.variable} ${plusJakartaSans.variable} dark`}
    >
      <body
        suppressHydrationWarning
        className="bg-[#060b16] text-[#f7f2e8] font-sans antialiased selection:bg-[#f5a631]/30 selection:text-[#fff7e6] overflow-x-hidden"
      >
        {children}
      </body>
    </html>
  );
}
