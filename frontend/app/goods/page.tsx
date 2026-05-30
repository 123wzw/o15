'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import Link from 'next/link';
import { ethers } from 'ethers';
import { useWeb3 } from '@/context/Web3Context';

interface Goods {
  goodsId: number;
  name: string;
  description: string;
  batchNumber: string;
  quantity: number;
  unit: string;
  value: string;
  currentOwner: string;
  status: string;
  createdAt: number;
}

export default function GoodsPage() {
  const [goods, setGoods] = useState<Goods[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const { contract, isConnected } = useWeb3();

  const [formData, setFormData] = useState({
    name: '',
    description: '',
    batchNumber: '',
    quantity: 0,
    unit: '件',
    value: 0,
    ipfsHash: '',
  });

  useEffect(() => {
    fetchGoods();
  }, []);

  const fetchGoods = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const res = await axios.get(`${apiUrl}/goods?limit=50`);
      setGoods(res.data.data);
    } catch (error) {
      console.error('Failed to fetch goods:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateGoods = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contract) return;

    try {
      const tx = await contract.createGoods(
        formData.name,
        formData.description,
        formData.batchNumber,
        formData.quantity,
        formData.unit,
        ethers.parseEther(formData.value.toString()),
        formData.ipfsHash
      );
      await tx.wait();
      setShowModal(false);
      fetchGoods();
    } catch (error) {
      console.error('Failed to create goods:', error);
    }
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      Created: 'bg-blue-100 text-blue-800',
      InTransit: 'bg-yellow-100 text-yellow-800',
      Delivered: 'bg-green-100 text-green-800',
      Financed: 'bg-purple-100 text-purple-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  const getStatusText = (status: string) => {
    const texts: Record<string, string> = {
      Created: '已创建',
      InTransit: '运输中',
      Delivered: '已交付',
      Financed: '已融资',
    };
    return texts[status] || status;
  };

  if (loading) {
    return <div className="flex justify-center items-center h-64">加载中...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">货物列表</h1>
        {isConnected && (
          <button
            onClick={() => setShowModal(true)}
            className="bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg"
          >
            创建货物
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {goods.map((item) => (
          <Link
            key={item.goodsId}
            href={`/goods/${item.goodsId}`}
            className="bg-white rounded-xl shadow-md p-6 hover:shadow-lg transition-shadow"
          >
            <div className="flex justify-between items-start mb-4">
              <h3 className="text-lg font-semibold text-gray-900">{item.name}</h3>
              <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(item.status)}`}>
                {getStatusText(item.status)}
              </span>
            </div>
            <p className="text-gray-600 text-sm mb-4 line-clamp-2">{item.description}</p>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">批次号:</span>
                <span className="text-gray-900">{item.batchNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">数量:</span>
                <span className="text-gray-900">{item.quantity} {item.unit}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">价值:</span>
                <span className="text-gray-900">{ethers.formatEther(item.value)} ETH</span>
              </div>
            </div>
          </Link>
        ))}
      </div>

      {goods.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-500">暂无货物数据</p>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-8 max-w-md w-full mx-4">
            <h2 className="text-xl font-bold mb-6">创建货物</h2>
            <form onSubmit={handleCreateGoods} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">名称</label>
                <input
                  type="text"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">描述</label>
                <textarea
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  rows={3}
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">批次号</label>
                  <input
                    type="text"
                    value={formData.batchNumber}
                    onChange={(e) => setFormData({ ...formData, batchNumber: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">数量</label>
                  <input
                    type="number"
                    value={formData.quantity}
                    onChange={(e) => setFormData({ ...formData, quantity: parseInt(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                    required
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">单位</label>
                  <input
                    type="text"
                    value={formData.unit}
                    onChange={(e) => setFormData({ ...formData, unit: e.target.value })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">价值 (ETH)</label>
                  <input
                    type="number"
                    step="0.01"
                    value={formData.value}
                    onChange={(e) => setFormData({ ...formData, value: parseFloat(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                    required
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">IPFS Hash</label>
                <input
                  type="text"
                  value={formData.ipfsHash}
                  onChange={(e) => setFormData({ ...formData, ipfsHash: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              </div>
              <div className="flex space-x-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700"
                >
                  创建
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
