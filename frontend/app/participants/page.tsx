'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import dayjs from 'dayjs';

interface Participant {
  account: string;
  name: string;
  role: string;
  isVerified: boolean;
  createdAt: number;
}

export default function ParticipantsPage() {
  const [participants, setParticipants] = useState<Participant[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchParticipants();
  }, []);

  const fetchParticipants = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const res = await axios.get(`${apiUrl}/participants?limit=50`);
      setParticipants(res.data.data);
    } catch (error) {
      console.error('Failed to fetch participants:', error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return <div className="flex justify-center items-center h-64">加载中...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">参与方</h1>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {participants.map((p) => (
          <div key={p.account} className="bg-white rounded-xl shadow-md p-6">
            <div className="flex items-start justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">{p.name}</h3>
                <p className="text-sm text-gray-500">{p.role}</p>
              </div>
              <span
                className={`px-2 py-1 rounded-full text-xs font-medium ${
                  p.isVerified
                    ? 'bg-green-100 text-green-800'
                    : 'bg-yellow-100 text-yellow-800'
                }`}
              >
                {p.isVerified ? '已验证' : '待验证'}
              </span>
            </div>
            <div className="space-y-2 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">地址:</span>
                <span className="font-mono text-gray-900">
                  {p.account.slice(0, 10)}...{p.account.slice(-8)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">加入时间:</span>
                <span className="text-gray-900">
                  {dayjs.unix(p.createdAt).format('YYYY-MM-DD')}
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>

      {participants.length === 0 && (
        <div className="text-center py-12">
          <p className="text-gray-500">暂无参与方数据</p>
        </div>
      )}
    </div>
  );
}
