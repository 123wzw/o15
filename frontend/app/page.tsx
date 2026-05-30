'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import Link from 'next/link';

interface Stats {
  goodsCount: number;
  financeCount: number;
  participantCount: number;
}

export default function Home() {
  const [stats, setStats] = useState<Stats>({ goodsCount: 0, financeCount: 0, participantCount: 0 });

  useEffect(() => {
    const fetchStats = async () => {
      try {
        const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
        const [goodsRes, financeRes, participantsRes] = await Promise.all([
          axios.get(`${apiUrl}/goods?limit=1`),
          axios.get(`${apiUrl}/finance?limit=1`),
          axios.get(`${apiUrl}/participants?limit=1`),
        ]);
        setStats({
          goodsCount: goodsRes.data.total || 0,
          financeCount: financeRes.data.total || 0,
          participantCount: participantsRes.data.total || 0,
        });
      } catch (error) {
        console.error('Failed to fetch stats:', error);
      }
    };
    fetchStats();
  }, []);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
      <div className="text-center mb-16">
        <h1 className="text-4xl font-bold text-gray-900 mb-4">
          基于区块链的供应链金融平台
        </h1>
        <p className="text-xl text-gray-600 max-w-3xl mx-auto">
          实现货物确权、流转记录上链和融资申请功能，确保供应链数据透明、不可篡改
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-16">
        <div className="bg-white rounded-xl shadow-md p-8 text-center">
          <div className="text-5xl font-bold text-primary-600 mb-2">{stats.goodsCount}</div>
          <div className="text-gray-600">货物总数</div>
        </div>
        <div className="bg-white rounded-xl shadow-md p-8 text-center">
          <div className="text-5xl font-bold text-green-600 mb-2">{stats.financeCount}</div>
          <div className="text-gray-600">融资申请</div>
        </div>
        <div className="bg-white rounded-xl shadow-md p-8 text-center">
          <div className="text-5xl font-bold text-purple-600 mb-2">{stats.participantCount}</div>
          <div className="text-gray-600">参与方</div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-12">
        <Link href="/goods" className="block">
          <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
            <div className="text-2xl mb-4">📦</div>
            <h3 className="text-lg font-semibold mb-2">货物确权</h3>
            <p className="text-gray-600 text-sm">
              创建货物信息，确保所有权在区块链上唯一确认
            </p>
          </div>
        </Link>
        <Link href="/goods" className="block">
          <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
            <div className="text-2xl mb-4">🔄</div>
            <h3 className="text-lg font-semibold mb-2">流转记录</h3>
            <p className="text-gray-600 text-sm">
              记录货物流转全过程，实现可追溯的供应链
            </p>
          </div>
        </Link>
        <Link href="/finance" className="block">
          <div className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow">
            <div className="text-2xl mb-4">💰</div>
            <h3 className="text-lg font-semibold mb-2">融资服务</h3>
            <p className="text-gray-600 text-sm">
              基于货物价值的供应链金融服务，快速获取资金
            </p>
          </div>
        </Link>
      </div>

      <div className="bg-gradient-to-r from-primary-600 to-primary-700 rounded-xl p-8 text-white text-center">
        <h2 className="text-2xl font-bold mb-4">开始使用</h2>
        <p className="mb-6 opacity-90">
          连接您的MetaMask钱包，开始体验区块链供应链金融服务
        </p>
        <div className="flex justify-center space-x-4">
          <Link
            href="/goods"
            className="bg-white text-primary-600 px-6 py-3 rounded-lg font-semibold hover:bg-gray-100"
          >
            查看货物
          </Link>
          <Link
            href="/finance"
            className="border-2 border-white text-white px-6 py-3 rounded-lg font-semibold hover:bg-white hover:text-primary-600"
          >
            申请融资
          </Link>
        </div>
      </div>
    </div>
  );
}
