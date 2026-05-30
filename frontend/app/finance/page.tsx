'use client';

import { useEffect, useState } from 'react';
import axios from 'axios';
import { ethers } from 'ethers';
import dayjs from 'dayjs';
import { useWeb3 } from '@/context/Web3Context';

interface FinanceApplication {
  applicationId: number;
  goodsId: number;
  applicant: string;
  amount: string;
  interestRate: number;
  termDays: number;
  status: string;
  lender: string;
  createdAt: number;
  approvedAt: number;
  repaidAt: number;
}

export default function FinancePage() {
  const [applications, setApplications] = useState<FinanceApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const { contract, account, isConnected } = useWeb3();

  useEffect(() => {
    fetchApplications();
  }, []);

  const fetchApplications = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const res = await axios.get(`${apiUrl}/finance?limit=50`);
      setApplications(res.data.data);
    } catch (error) {
      console.error('Failed to fetch finance applications:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleApprove = async (applicationId: number, amount: string) => {
    if (!contract) return;
    try {
      const tx = await contract.approveFinance(applicationId, {
        value: ethers.parseEther(ethers.formatEther(amount)),
      });
      await tx.wait();
      fetchApplications();
    } catch (error) {
      console.error('Failed to approve finance:', error);
    }
  };

  const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
      Pending: 'bg-yellow-100 text-yellow-800',
      Approved: 'bg-green-100 text-green-800',
      Rejected: 'bg-red-100 text-red-800',
      Repaid: 'bg-blue-100 text-blue-800',
    };
    return colors[status] || 'bg-gray-100 text-gray-800';
  };

  const getStatusText = (status: string) => {
    const texts: Record<string, string> = {
      Pending: '待审核',
      Approved: '已批准',
      Rejected: '已拒绝',
      Repaid: '已还款',
    };
    return texts[status] || status;
  };

  if (loading) {
    return <div className="flex justify-center items-center h-64">加载中...</div>;
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex justify-between items-center mb-8">
        <h1 className="text-3xl font-bold text-gray-900">融资申请</h1>
      </div>

      <div className="bg-white rounded-xl shadow-md overflow-hidden">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                申请ID
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                关联货物
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                金额
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                期限/利率
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                状态
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                申请时间
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                操作
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {applications.map((app) => (
              <tr key={app.applicationId}>
                <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">
                  #{app.applicationId}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  货物 #{app.goodsId}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                  {ethers.formatEther(app.amount)} ETH
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {app.termDays}天 / {app.interestRate / 100}%
                </td>
                <td className="px-6 py-4 whitespace-nowrap">
                  <span className={`px-2 py-1 rounded-full text-xs font-medium ${getStatusColor(app.status)}`}>
                    {getStatusText(app.status)}
                  </span>
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                  {dayjs.unix(app.createdAt).format('YYYY-MM-DD HH:mm')}
                </td>
                <td className="px-6 py-4 whitespace-nowrap text-sm">
                  {app.status === 'Pending' && isConnected && account?.toLowerCase() !== app.applicant.toLowerCase() && (
                    <button
                      onClick={() => handleApprove(app.applicationId, app.amount)}
                      className="text-green-600 hover:text-green-900 font-medium"
                    >
                      批准
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {applications.length === 0 && (
          <div className="text-center py-12">
            <p className="text-gray-500">暂无融资申请</p>
          </div>
        )}
      </div>
    </div>
  );
}
