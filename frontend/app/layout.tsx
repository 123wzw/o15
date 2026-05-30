import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import { Web3Provider } from '@/context/Web3Context';
import Navbar from '@/components/Navbar';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: '供应链金融DApp',
  description: '基于区块链的供应链金融平台',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="zh-CN">
      <body className={inter.className}>
        <Web3Provider>
          <Navbar />
          <main className="min-h-screen pt-16">
            {children}
          </main>
        </Web3Provider>
      </body>
    </html>
  );
}
