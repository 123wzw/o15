'use client';

import { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { ethers, BrowserProvider } from 'ethers';

const CONTRACT_ABI = [
  'function registerParticipant(string, string)',
  'function participants(address) view returns (address, string, string, bool, uint256)',
  'function createGoods(string, string, string, uint256, string, uint256, string)',
  'function transferGoods(uint256, address, string, string)',
  'function batchTransferGoods(tuple[])',
  'function confirmDelivery(uint256)',
  'function applyFinance(uint256, uint256, uint256, uint256)',
  'function approveFinance(uint256)',
  'function addDocument(uint256, string, string, string, string, uint256)',
  'function addDocumentsBatch(uint256, string[], string[], string[], string[], uint256[])',
  'function getGoodsCount() view returns (uint256)',
  'function getTransferHistory(uint256, uint256, uint256) view returns (tuple[], uint256)',
  'function getAllTransferRecords(uint256) view returns (tuple[])',
  'function getUserGoods(address, uint256, uint256) view returns (uint256[], uint256)',
  'function getGoodsDocuments(uint256, uint256, uint256) view returns (tuple[], uint256)',
  'function goodsDocumentCount(uint256) view returns (uint256)',
  'function transferCount(uint256) view returns (uint256)',
  'function userGoodsCount(address) view returns (uint256)',
  'event ParticipantRegistered(address, string, string)',
  'event GoodsCreated(uint256, string, address)',
  'event GoodsTransferred(uint256, address, address, uint256)',
  'event GoodsBatchTransferred(uint256, uint256, address)',
  'event DocumentAdded(uint256, uint256, string, string, address)',
];

interface Web3ContextType {
  provider: BrowserProvider | null;
  signer: ethers.Signer | null;
  contract: ethers.Contract | null;
  account: string | null;
  isConnected: boolean;
  connectWallet: () => Promise<void>;
  disconnectWallet: () => void;
}

const Web3Context = createContext<Web3ContextType>({
  provider: null,
  signer: null,
  contract: null,
  account: null,
  isConnected: false,
  connectWallet: async () => {},
  disconnectWallet: () => {},
});

export function Web3Provider({ children }: { children: ReactNode }) {
  const [provider, setProvider] = useState<BrowserProvider | null>(null);
  const [signer, setSigner] = useState<ethers.Signer | null>(null);
  const [contract, setContract] = useState<ethers.Contract | null>(null);
  const [account, setAccount] = useState<string | null>(null);

  const isConnected = !!account;

  useEffect(() => {
    if (typeof window !== 'undefined' && (window as any).ethereum) {
      const initProvider = new ethers.BrowserProvider((window as any).ethereum);
      setProvider(initProvider);
    }
  }, []);

  const connectWallet = async () => {
    if (!provider) return;
    try {
      const accounts = await provider.send('eth_requestAccounts', []);
      if (accounts.length > 0) {
        const signerInstance = await provider.getSigner();
        setSigner(signerInstance);
        setAccount(accounts[0]);
        
        const contractAddress = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS;
        if (contractAddress) {
          const contractInstance = new ethers.Contract(contractAddress, CONTRACT_ABI, signerInstance);
          setContract(contractInstance);
        }
      }
    } catch (error) {
        console.error('Failed to connect wallet:', error);
      }
  };

  const disconnectWallet = () => {
    setSigner(null);
    setContract(null);
    setAccount(null);
  };

  return (
    <Web3Context.Provider
      value={{
        provider,
        signer,
        contract,
        account,
        isConnected,
        connectWallet,
        disconnectWallet,
      }}
    >
      {children}
    </Web3Context.Provider>
  );
}

export function useWeb3() {
  return useContext(Web3Context);
}
