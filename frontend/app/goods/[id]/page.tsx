'use client';

import { useEffect, useState, useCallback } from 'react';
import axios from 'axios';
import { ethers } from 'ethers';
import dayjs from 'dayjs';
import { useWeb3 } from '@/context/Web3Context';
import DocumentPreview from '@/components/DocumentPreview';
import FileUpload from '@/components/FileUpload';

interface GoodsDetail {
  goodsId: number;
  name: string;
  description: string;
  batchNumber: string;
  quantity: number;
  unit: string;
  value: string;
  currentOwner: string;
  status: string;
  ipfsHash: string;
  createdAt: number;
  updatedAt: number;
  transferHistory: TransferRecord[];
}

interface TransferRecord {
  id: number;
  from: string;
  to: string;
  timestamp: number;
  location: string;
  remark: string;
}

interface IpfsDocument {
  documentId: number;
  cid: string;
  docType: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  uploadedBy: string;
  timestamp: number;
  transactionHash?: string;
  blockNumber?: number;
}

const IPFS_GATEWAY = process.env.NEXT_PUBLIC_IPFS_GATEWAY || 'https://ipfs.io/ipfs';

export default function GoodsDetailPage({ params }: { params: { id: string } }) {
  const [goods, setGoods] = useState<GoodsDetail | null>(null);
  const [documents, setDocuments] = useState<IpfsDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [showFinanceModal, setShowFinanceModal] = useState(false);
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [activeTab, setActiveTab] = useState<'timeline' | 'documents'>('timeline');
  const [verificationResult, setVerificationResult] = useState<{
    verified: boolean;
    cid: string;
    onChainHash: string;
  } | null>(null);
  const { contract, account, isConnected } = useWeb3();

  const [transferData, setTransferData] = useState({
    toAddress: '',
    location: '',
    remark: '',
  });

  const [financeData, setFinanceData] = useState({
    amount: 0,
    interestRate: 500,
    termDays: 30,
  });

  useEffect(() => {
    fetchGoodsDetail();
    fetchDocuments();
  }, [params.id]);

  const fetchGoodsDetail = async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const res = await axios.get(`${apiUrl}/goods/${params.id}`);
      setGoods(res.data);
    } catch (error) {
      console.error('Failed to fetch goods detail:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchDocuments = useCallback(async () => {
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';
      const res = await axios.get(`${apiUrl}/documents/goods/${params.id}`);
      setDocuments(res.data.data || []);
    } catch (error) {
      console.error('Failed to fetch documents:', error);
    }
  }, [params.id]);

  const handleVerifyDocument = async (doc: IpfsDocument) => {
    if (!contract || !goods) return;

    try {
      const [chainDocs, total] = await contract.getGoodsDocuments(goods.goodsId, 0, 50);
      const chainDoc = chainDocs.find((d: any) => Number(d[0]) === doc.documentId);

      if (chainDoc) {
        const onChainCid = chainDoc[2];
        setVerificationResult({
          verified: onChainCid === doc.cid,
          cid: doc.cid,
          onChainHash: onChainCid,
        });
      }
    } catch (error) {
      console.error('Verification failed:', error);
      setVerificationResult({
        verified: false,
        cid: doc.cid,
        onChainHash: '验证失败',
      });
    }
  };

  const handleTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contract) return;

    try {
      const tx = await contract.transferGoods(
        parseInt(params.id),
        transferData.toAddress,
        transferData.location,
        transferData.remark
      );
      await tx.wait();
      setShowTransferModal(false);
      fetchGoodsDetail();
    } catch (error) {
      console.error('Failed to transfer goods:', error);
    }
  };

  const handleFinance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contract) return;

    try {
      const tx = await contract.applyFinance(
        parseInt(params.id),
        ethers.parseEther(financeData.amount.toString()),
        financeData.interestRate,
        financeData.termDays
      );
      await tx.wait();
      setShowFinanceModal(false);
    } catch (error) {
      console.error('Failed to apply finance:', error);
    }
  };

  const handleAddDocumentOnChain = async (doc: IpfsDocument) => {
    if (!contract) return;

    try {
      const tx = await contract.addDocument(
        goods!.goodsId,
        doc.cid,
        doc.docType,
        doc.fileName,
        doc.mimeType,
        doc.fileSize
      );
      await tx.wait();
      fetchDocuments();
    } catch (error) {
      console.error('Failed to add document on-chain:', error);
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

  if (!goods) {
    return <div className="text-center py-12">未找到该货物</div>;
  }

  const isOwner = account?.toLowerCase() === goods.currentOwner.toLowerCase();

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        <div className="lg:col-span-2">
          <div className="bg-white rounded-xl shadow-md p-6 mb-6">
            <div className="flex justify-between items-start mb-6">
              <div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">{goods.name}</h1>
                <p className="text-gray-600">批次号: {goods.batchNumber}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${getStatusColor(goods.status)}`}>
                {getStatusText(goods.status)}
              </span>
            </div>

            <p className="text-gray-700 mb-6">{goods.description}</p>

            <div className="grid grid-cols-2 gap-4 mb-6">
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="text-sm text-gray-500">数量</div>
                <div className="text-xl font-semibold">{goods.quantity} {goods.unit}</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="text-sm text-gray-500">价值</div>
                <div className="text-xl font-semibold">{ethers.formatEther(goods.value)} ETH</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="text-sm text-gray-500">创建时间</div>
                <div className="text-lg font-medium">{dayjs.unix(goods.createdAt).format('YYYY-MM-DD HH:mm')}</div>
              </div>
              <div className="bg-gray-50 rounded-lg p-4">
                <div className="text-sm text-gray-500">当前持有</div>
                <div className="text-lg font-mono text-sm">{goods.currentOwner.slice(0, 10)}...</div>
              </div>
            </div>

            {isConnected && isOwner && goods.status !== 'Financed' && (
              <div className="flex space-x-4">
                <button
                  onClick={() => setShowTransferModal(true)}
                  className="flex-1 bg-primary-600 hover:bg-primary-700 text-white px-4 py-2 rounded-lg"
                >
                  转移货物
                </button>
                <button
                  onClick={() => setShowFinanceModal(true)}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg"
                >
                  申请融资
                </button>
                <button
                  onClick={() => setShowUploadModal(true)}
                  className="flex-1 bg-orange-600 hover:bg-orange-700 text-white px-4 py-2 rounded-lg"
                >
                  上传凭证
                </button>
              </div>
            )}
          </div>

          {/* 双重验证状态栏 */}
          {verificationResult && (
            <div className={`mb-6 rounded-xl p-4 flex items-center space-x-3 ${
              verificationResult.verified ? 'bg-green-50 border border-green-200' : 'bg-red-50 border border-red-200'
            }`}>
              {verificationResult.verified ? (
                <svg className="w-6 h-6 text-green-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                </svg>
              ) : (
                <svg className="w-6 h-6 text-red-500 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                  <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
                </svg>
              )}
              <div>
                <div className={`font-medium ${verificationResult.verified ? 'text-green-800' : 'text-red-800'}`}>
                  {verificationResult.verified ? '双重验证通过' : '验证不匹配'}
                </div>
                <div className={`text-xs ${verificationResult.verified ? 'text-green-600' : 'text-red-600'}`}>
                  链上 CID: {verificationResult.onChainHash}
                </div>
              </div>
              <button
                onClick={() => setVerificationResult(null)}
                className="ml-auto text-gray-400 hover:text-gray-600"
              >
                ✕
              </button>
            </div>
          )}

          {/* Tab 切换：溯源时间轴 / 文档凭证 */}
          <div className="bg-white rounded-xl shadow-md overflow-hidden">
            <div className="flex border-b">
              <button
                onClick={() => setActiveTab('timeline')}
                className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
                  activeTab === 'timeline'
                    ? 'text-primary-600 border-b-2 border-primary-600 bg-primary-50'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                溯源时间轴
              </button>
              <button
                onClick={() => setActiveTab('documents')}
                className={`flex-1 px-6 py-3 text-sm font-medium transition-colors ${
                  activeTab === 'documents'
                    ? 'text-primary-600 border-b-2 border-primary-600 bg-primary-50'
                    : 'text-gray-500 hover:text-gray-700'
                }`}
              >
                文档凭证 ({documents.length})
              </button>
            </div>

            <div className="p-6">
              {activeTab === 'timeline' && (
                <div className="relative pl-6">
                  <div className="relative timeline-item pl-8 pb-8">
                    <div className="timeline-dot"></div>
                    <div className="text-sm text-gray-500 mb-1">
                      {dayjs.unix(goods.createdAt).format('YYYY-MM-DD HH:mm')}
                    </div>
                    <div className="font-medium">货物创建</div>
                    <div className="text-sm text-gray-600">批次号: {goods.batchNumber}</div>
                  </div>

                  {goods.transferHistory.map((record) => (
                    <div key={record.id} className="relative timeline-item pl-8 pb-8">
                      <div className="timeline-dot"></div>
                      <div className="text-sm text-gray-500 mb-1">
                        {dayjs.unix(record.timestamp).format('YYYY-MM-DD HH:mm')}
                      </div>
                      <div className="font-medium">货物流转</div>
                      <div className="text-sm text-gray-600">
                        从 {record.from.slice(0, 8)}... 转移至 {record.to.slice(0, 8)}...
                      </div>
                      {record.location && (
                        <div className="text-sm text-gray-600">地点: {record.location}</div>
                      )}
                      {record.remark && (
                        <div className="text-sm text-gray-600">备注: {record.remark}</div>
                      )}
                    </div>
                  ))}

                  {goods.status === 'Delivered' && (
                    <div className="relative pl-8">
                      <div className="timeline-dot"></div>
                      <div className="font-medium">货物已交付</div>
                    </div>
                  )}
                </div>
              )}

              {activeTab === 'documents' && (
                <DocumentPreview
                  documents={documents}
                  onVerify={handleVerifyDocument}
                />
              )}
            </div>
          </div>
        </div>

        {/* 右侧信息栏 */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-xl shadow-md p-6 sticky top-24 mb-6">
            <h3 className="font-bold mb-4">货物信息</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-500">ID:</span>
                <span className="font-mono">#{goods.goodsId}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">IPFS:</span>
                <span className="font-mono text-xs" title={goods.ipfsHash}>
                  {goods.ipfsHash ? `${goods.ipfsHash.slice(0, 12)}...` : '-'}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-500">更新时间:</span>
                <span>{dayjs.unix(goods.updatedAt).format('MM-DD HH:mm')}</span>
              </div>
            </div>
          </div>

          {/* 双重验证说明卡片 */}
          <div className="bg-gradient-to-br from-blue-50 to-indigo-50 rounded-xl shadow-md p-6 border border-blue-100">
            <div className="flex items-center space-x-2 mb-3">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
              </svg>
              <h3 className="font-bold text-blue-900">双重验证机制</h3>
            </div>
            <div className="text-xs text-blue-800 space-y-2">
              <div className="flex items-start space-x-2">
                <span className="bg-blue-200 text-blue-800 rounded px-1.5 py-0.5 font-bold text-[10px]">链上</span>
                <span>CID 存储在智能合约中，不可篡改</span>
              </div>
              <div className="flex items-start space-x-2">
                <span className="bg-indigo-200 text-indigo-800 rounded px-1.5 py-0.5 font-bold text-[10px]">链下</span>
                <span>原始文件存储在 IPFS，通过网关查看</span>
              </div>
              <div className="pt-2 border-t border-blue-200 mt-2">
                <p>验证时对比链上 CID 与 IPFS 文件内容哈希，确保凭证未被替换或篡改。</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 上传凭证弹窗 */}
      {showUploadModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-8 max-w-lg w-full mx-4">
            <h2 className="text-xl font-bold mb-2">上传凭证文档</h2>
            <p className="text-sm text-gray-500 mb-6">
              文件将上传至 IPFS 分布式存储，CID 将记录到链上实现双重验证
            </p>
            <FileUpload
              goodsId={parseInt(params.id)}
              onUploadComplete={() => {
                fetchDocuments();
                setShowUploadModal(false);
              }}
            />
            <button
              onClick={() => setShowUploadModal(false)}
              className="mt-4 w-full border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50"
            >
              关闭
            </button>
          </div>
        </div>
      )}

      {showTransferModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-8 max-w-md w-full mx-4">
            <h2 className="text-xl font-bold mb-6">转移货物</h2>
            <form onSubmit={handleTransfer} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">接收地址</label>
                <input
                  type="text"
                  value={transferData.toAddress}
                  onChange={(e) => setTransferData({ ...transferData, toAddress: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  placeholder="0x..."
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">地点</label>
                <input
                  type="text"
                  value={transferData.location}
                  onChange={(e) => setTransferData({ ...transferData, location: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">备注</label>
                <textarea
                  value={transferData.remark}
                  onChange={(e) => setTransferData({ ...transferData, remark: e.target.value })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  rows={2}
                />
              </div>
              <div className="flex space-x-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowTransferModal(false)}
                  className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-primary-600 text-white px-4 py-2 rounded-lg hover:bg-primary-700"
                >
                  确认转移
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showFinanceModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl p-8 max-w-md w-full mx-4">
            <h2 className="text-xl font-bold mb-6">申请融资</h2>
            <form onSubmit={handleFinance} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">融资金额 (ETH)</label>
                <input
                  type="number"
                  step="0.01"
                  value={financeData.amount}
                  onChange={(e) => setFinanceData({ ...financeData, amount: parseFloat(e.target.value) })}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  required
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">利率 (bps)</label>
                  <input
                    type="number"
                    value={financeData.interestRate}
                    onChange={(e) => setFinanceData({ ...financeData, interestRate: parseInt(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">期限 (天)</label>
                  <input
                    type="number"
                    value={financeData.termDays}
                    onChange={(e) => setFinanceData({ ...financeData, termDays: parseInt(e.target.value) })}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex space-x-4 pt-4">
                <button
                  type="button"
                  onClick={() => setShowFinanceModal(false)}
                  className="flex-1 border border-gray-300 text-gray-700 px-4 py-2 rounded-lg hover:bg-gray-50"
                >
                  取消
                </button>
                <button
                  type="submit"
                  className="flex-1 bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700"
                >
                  提交申请
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
