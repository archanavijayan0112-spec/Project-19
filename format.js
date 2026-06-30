import { Fraunces, Inter, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/Navbar';

const fraunces = Fraunces({
  subsets: ['latin'],
  variable: '--font-display',
  weight: ['400', '500', '600'],
  style: ['normal', 'italic'],
});
const inter = Inter({ subsets: ['latin'], variable: '--font-body' });
const mono = JetBrains_Mono({ subsets: ['latin'], variable: '--font-mono', weight: ['400', '500'] });

export const metadata = {
  title: 'Shelfsense — shop, smarter',
  description:
    'An e-commerce storefront with AI-powered personalized recommendations, built with Next.js, MongoDB, TensorFlow.js, and Stripe.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className={`${fraunces.variable} ${inter.variable} ${mono.variable}`}>
      <body className="font-body">
        <Navbar />
        <main>{children}</main>
        <footer className="border-t border-ink/10 px-6 py-10 text-center font-mono text-[11px] text-ink/40">
          Shelfsense — demo storefront · Next.js · MongoDB · TensorFlow.js · Stripe
        </footer>
      </body>
    </html>
  );
}
