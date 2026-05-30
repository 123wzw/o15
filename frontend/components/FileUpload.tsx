'use client';

import { useState, useRef } from 'react';
import axios from 'axios';

interface FileUploadProps {
  goodsId: number;
  onUploadComplete?: () => void;
}

const ACCEPTED_TYPES = '.pdf,.png,.jpg,.jpeg,.gif,.webp,.svg';

export default function FileUpload({ goodsId, onUploadComplete }: FileUploadProps) {
  const [files, setFiles] = useState<File[]>([]);
  const [docTypes, setDocTypes] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState<Record<string, number>>({});
  const [dragOver, setDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const DOC_TYPE_OPTIONS = [
    { value: 'contract', label: '合同' },
    { value: 'invoice', label: '发票' },
    { value: 'receipt', label: '收据' },
    { value: 'certificate', label: '证书' },
    { value: 'photo', label: '照片' },
    { value: 'bill_of_lading', label: '提单' },
    { value: 'inspection', label: '检验报告' },
    { value: 'other', label: '其他' },
  ];

  const handleFileSelect = (selectedFiles: FileList | null) => {
    if (!selectedFiles) return;
    const newFiles = Array.from(selectedFiles).slice(0, 5 - files.length);
    setFiles([...files, ...newFiles]);
    setDocTypes([...docTypes, ...newFiles.map(() => 'other')]);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    handleFileSelect(e.dataTransfer.files);
  };

  const removeFile = (index: number) => {
    setFiles(files.filter((_, i) => i !== index));
    setDocTypes(docTypes.filter((_, i) => i !== index));
  };

  const updateDocType = (index: number, type: string) => {
    const newTypes = [...docTypes];
    newTypes[index] = type;
    setDocTypes(newTypes);
  };

  const handleUpload = async () => {
    if (files.length === 0) return;
    setUploading(true);

    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001/api';

    try {
      for (let i = 0; i < files.length; i++) {
        const formData = new FormData();
        formData.append('file', files[i]);
        formData.append('docType', docTypes[i]);

        setProgress({ ...progress, [i]: 50 });

        await axios.post(`${apiUrl}/documents/upload/${goodsId}`, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (event) => {
            if (event.total) {
              setProgress((prev) => ({
                ...prev,
                [i]: Math.round((event.loaded / event.total) * 100),
              }));
            }
          },
        });

        setProgress((prev) => ({ ...prev, [i]: 100 }));
      }

      setFiles([]);
      setDocTypes([]);
      setProgress({});
      onUploadComplete?.();
    } catch (error) {
      console.error('Upload failed:', error);
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-4">
      <div
        className={`border-2 border-dashed rounded-lg p-8 text-center transition-colors ${
          dragOver ? 'border-primary-500 bg-primary-50' : 'border-gray-300 hover:border-gray-400'
        }`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        <svg className="w-12 h-12 mx-auto text-gray-400 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M7 16a4 4 0 01-.88-7.903A5 5 0 1115.9 6L16 6a5 5 0 011 9.9M15 13l-3-3m0 0l-3 3m3-3v12" />
        </svg>
        <p className="text-gray-600 mb-2">拖放文件到此处，或点击选择文件</p>
        <p className="text-xs text-gray-400">支持 PDF、PNG、JPG 格式，单个文件最大 50MB，最多5个文件</p>
        <input
          ref={fileInputRef}
          type="file"
          accept={ACCEPTED_TYPES}
          multiple
          className="hidden"
          onChange={(e) => handleFileSelect(e.target.files)}
        />
        <button
          onClick={() => fileInputRef.current?.click()}
          className="mt-3 px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
        >
          选择文件
        </button>
      </div>

      {files.length > 0 && (
        <div className="space-y-3">
          {files.map((file, index) => (
            <div key={index} className="flex items-center space-x-3 bg-gray-50 rounded-lg p-3">
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-1">
                  <span className="text-sm font-medium text-gray-900 truncate">{file.name}</span>
                  <button
                    onClick={() => removeFile(index)}
                    className="text-gray-400 hover:text-red-500 text-xs ml-2"
                  >
                    移除
                  </button>
                </div>
                <div className="flex items-center space-x-3">
                  <select
                    value={docTypes[index]}
                    onChange={(e) => updateDocType(index, e.target.value)}
                    className="text-xs border border-gray-200 rounded px-2 py-1 bg-white"
                  >
                    {DOC_TYPE_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                  <span className="text-xs text-gray-400">
                    {(file.size / 1024).toFixed(1)} KB
                  </span>
                  {progress[index] !== undefined && (
                    <div className="flex-1">
                      <div className="bg-gray-200 rounded-full h-1.5">
                        <div
                          className="bg-primary-600 h-1.5 rounded-full transition-all"
                          style={{ width: `${progress[index]}%` }}
                        />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          <button
            onClick={handleUpload}
            disabled={uploading}
            className="w-full bg-primary-600 hover:bg-primary-700 disabled:opacity-50 text-white px-4 py-2.5 rounded-lg font-medium"
          >
            {uploading ? '上传中...' : `上传 ${files.length} 个文件到 IPFS`}
          </button>
        </div>
      )}
    </div>
  );
}
