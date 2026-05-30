'use client';

import Link from 'next/link';
import { useWeb3 } from '@/context/Web3Context';

export default function Navbar() {
  const { isConnected, account, connectWallet, disconnectWallet } = useWeb3();

  return (
    <nav className="fixed top-0 left-0 right-0 bg-white shadow-sm z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          <div className="flex items-center space-x-8">
            <Link href="/" className="text-xl font-bold text-primary-600">
              供应链金融
            </Link>
            <div className="hidden md:flex space-x-4">
              <Link href="/" className="text-gray-700 hover:text-primary-600 px-3 py-2">
                首页
              </Link>
              <Link href="/goods" className="text-gray-700 hover:text-primary-600 px-3 py-2">
                货物列表
              </Link>
              <Link href="/finance" className="text-gray-700 hover:text-primary-600 px-3 py-2">
                融资申请
              </Link>
              <Link href="/participants" className="text-gray-700 hover:text-primary-600 px-3 py-2">
                参与方
              </Link>
            </div>
          </div>
          <div>
            {isConnected ? (
              <div className="flex items-center space-x-4">
                <span className="text-sm text-gray-600">
                  {account?.slice(0, 6)}...{account?.slice(-4)}
                </span>
                <button
                  onClick={disconnectWallet}
                  className="bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg text-sm"
                >
                  断开连接
                </button>
              </div>
            ) : (
              <button
                onClick={connectWallet}
                className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg"
              >
                连接钱包
              </button>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
