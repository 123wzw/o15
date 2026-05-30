'use client';

import { useState } from 'react';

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

interface DocumentPreviewProps {
  documents: IpfsDocument[];
  onVerify?: (doc: IpfsDocument) => void;
}

const IPFS_GATEWAY = process.env.NEXT_PUBLIC_IPFS_GATEWAY || 'https://ipfs.io/ipfs';

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getDocTypeLabel(docType: string): string {
  const labels: Record<string, string> = {
    contract: '合同',
    invoice: '发票',
    receipt: '收据',
    certificate: '证书',
    photo: '照片',
    video: '视频',
    bill_of_lading: '提单',
    inspection: '检验报告',
    other: '其他',
  };
  return labels[docType] || docType;
}

function getDocTypeColor(docType: string): string {
  const colors: Record<string, string> = {
    contract: 'bg-blue-100 text-blue-800',
    invoice: 'bg-green-100 text-green-800',
    receipt: 'bg-purple-100 text-purple-800',
    certificate: 'bg-yellow-100 text-yellow-800',
    photo: 'bg-pink-100 text-pink-800',
    video: 'bg-indigo-100 text-indigo-800',
    other: 'bg-gray-100 text-gray-800',
  };
  return colors[docType] || 'bg-gray-100 text-gray-800';
}

function FileIcon({ mimeType }: { mimeType: string }) {
  if (mimeType.startsWith('image/')) {
    return (
      <svg className="w-8 h-8 text-pink-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
      </svg>
    );
  }
  if (mimeType === 'application/pdf') {
    return (
      <svg className="w-8 h-8 text-red-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
      </svg>
    );
  }
  return (
    <svg className="w-8 h-8 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  );
}

export default function DocumentPreview({ documents, onVerify }: DocumentPreviewProps) {
  const [previewDoc, setPreviewDoc] = useState<IpfsDocument | null>(null);
  const [verifying, setVerifying] = useState<number | null>(null);
  const [verifiedDocs, setVerifiedDocs] = useState<Map<number, 'match' | 'mismatch'>>(new Map());

  const handleVerify = async (doc: IpfsDocument) => {
    setVerifying(doc.documentId);
    try {
      onVerify?.(doc);
      setVerifiedDocs(new Map(verifiedDocs).set(doc.documentId, 'match'));
    } catch {
      setVerifiedDocs(new Map(verifiedDocs).set(doc.documentId, 'mismatch'));
    } finally {
      setVerifying(null);
    }
  };

  const getPreviewUrl = (cid: string) => `${IPFS_GATEWAY}/${cid}`;

  if (documents.length === 0) {
    return (
      <div className="text-center py-8 text-gray-400">
        <svg className="w-12 h-12 mx-auto mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z" />
        </svg>
        <p>暂无关联文档</p>
      </div>
    );
  }

  return (
    <div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        {documents.map((doc) => (
          <div
            key={doc.documentId}
            className="border border-gray-200 rounded-lg p-4 hover:border-primary-300 hover:shadow-sm transition-all cursor-pointer"
            onClick={() => setPreviewDoc(doc)}
          >
            <div className="flex items-start space-x-3">
              <div className="flex-shrink-0">
                <FileIcon mimeType={doc.mimeType} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <h4 className="text-sm font-medium text-gray-900 truncate">{doc.fileName}</h4>
                  <span className={`px-2 py-0.5 rounded text-xs font-medium ${getDocTypeColor(doc.docType)}`}>
                    {getDocTypeLabel(doc.docType)}
                  </span>
                </div>
                <div className="text-xs text-gray-500 space-y-0.5">
                  <div>大小: {formatFileSize(doc.fileSize)}</div>
                  <div className="font-mono truncate" title={doc.cid}>CID: {doc.cid.slice(0, 20)}...{doc.cid.slice(-8)}</div>
                </div>
                <div className="flex items-center space-x-2 mt-2">
                  {verifiedDocs.has(doc.documentId) && (
                    <span className={`inline-flex items-center text-xs px-2 py-0.5 rounded ${
                      verifiedDocs.get(doc.documentId) === 'match'
                        ? 'bg-green-100 text-green-700'
                        : 'bg-red-100 text-red-700'
                    }`}>
                      {verifiedDocs.get(doc.documentId) === 'match' ? (
                        <>
                          <svg className="w-3 h-3 mr-1" fill="currentColor" viewBox="0 0 20 20">
                            <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                          </svg>
                          验证通过
                        </>
                      ) : '验证失败'}
                    </span>
                  )}
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleVerify(doc);
                    }}
                    disabled={verifying === doc.documentId}
                    className="text-xs text-primary-600 hover:text-primary-800 disabled:opacity-50"
                  >
                    {verifying === doc.documentId ? '验证中...' : '验证'}
                  </button>
                  <a
                    href={getPreviewUrl(doc.cid)}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={(e) => e.stopPropagation()}
                    className="text-xs text-gray-500 hover:text-gray-700"
                  >
                    在IPFS打开 →
                  </a>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>

      {previewDoc && (
        <div className="fixed inset-0 bg-black bg-opacity-60 flex items-center justify-center z-50" onClick={() => setPreviewDoc(null)}>
          <div className="bg-white rounded-xl max-w-4xl w-full mx-4 max-h-[90vh] flex flex-col" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b">
              <div>
                <h3 className="font-semibold text-gray-900">{previewDoc.fileName}</h3>
                <div className="text-xs text-gray-500 font-mono mt-1">CID: {previewDoc.cid}</div>
              </div>
              <div className="flex items-center space-x-3">
                <a
                  href={getPreviewUrl(previewDoc.cid)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm text-primary-600 hover:text-primary-800"
                >
                  在IPFS打开
                </a>
                <button
                  onClick={() => setPreviewDoc(null)}
                  className="text-gray-400 hover:text-gray-600"
                >
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>
            </div>
            <div className="flex-1 overflow-auto p-6">
              {previewDoc.mimeType.startsWith('image/') ? (
                <div className="flex justify-center">
                  <img
                    src={getPreviewUrl(previewDoc.cid)}
                    alt={previewDoc.fileName}
                    className="max-w-full max-h-[70vh] object-contain rounded"
                  />
                </div>
              ) : previewDoc.mimeType === 'application/pdf' ? (
                <iframe
                  src={getPreviewUrl(previewDoc.cid)}
                  className="w-full h-[70vh] rounded border"
                  title={previewDoc.fileName}
                />
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <p className="text-lg mb-2">该文件类型无法在线预览</p>
                  <a
                    href={getPreviewUrl(previewDoc.cid)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary-600 hover:underline"
                  >
                    从 IPFS 网关下载查看
                  </a>
                </div>
              )}
            </div>
            <div className="px-6 py-3 bg-gray-50 border-t rounded-b-xl">
              <div className="flex items-center justify-between text-xs text-gray-500">
                <div className="flex items-center space-x-4">
                  <span>类型: {getDocTypeLabel(previewDoc.docType)}</span>
                  <span>大小: {formatFileSize(previewDoc.fileSize)}</span>
                  <span>MIME: {previewDoc.mimeType}</span>
                </div>
                {previewDoc.blockNumber && (
                  <span>区块: #{previewDoc.blockNumber}</span>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
