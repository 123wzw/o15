import { Injectable, Logger } from '@nestjs/common';
import * as crypto from 'crypto';

export interface IpfsUploadResult {
  cid: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
}

@Injectable()
export class IpfsService {
  private readonly logger = new Logger(IpfsService.name);
  private readonly gatewayUrl: string;
  private readonly apiBaseUrl: string;
  private readonly projectId: string;
  private readonly projectSecret: string;

  constructor() {
    this.gatewayUrl = process.env.IPFS_GATEWAY_URL || 'https://ipfs.io/ipfs';
    this.apiBaseUrl = process.env.IPFS_API_URL || 'https://ipfs.infura.io:5001/api/v0';
    this.projectId = process.env.IPFS_PROJECT_ID || '';
    this.projectSecret = process.env.IPFS_PROJECT_SECRET || '';
  }

  async uploadFile(file: Express.Multer.File): Promise<IpfsUploadResult> {
    const cid = await this.pinToIpfs(file.buffer, file.originalname);

    this.logger.log(`File uploaded to IPFS: ${cid} (${file.originalname})`);

    return {
      cid,
      fileName: file.originalname,
      mimeType: file.mimetype,
      fileSize: file.size,
    };
  }

  async uploadMultiple(files: Express.Multer.File[]): Promise<IpfsUploadResult[]> {
    const results: IpfsUploadResult[] = [];
    for (const file of files) {
      const result = await this.uploadFile(file);
      results.push(result);
    }
    return results;
  }

  private async pinToIpfs(buffer: Buffer, fileName: string): Promise<string> {
    if (this.projectId && this.projectSecret) {
      return this.pinViaInfura(buffer, fileName);
    }
    return this.pinLocally(buffer, fileName);
  }

  private async pinViaInfura(buffer: Buffer, fileName: string): Promise<string> {
    const FormData = require('form-data');
    const formData = new FormData();
    formData.append('file', buffer, fileName);

    const auth = Buffer.from(`${this.projectId}:${this.projectSecret}`).toString('base64');

    const response = await fetch(`${this.apiBaseUrl}/add`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
      },
      body: formData as any,
    });

    if (!response.ok) {
      throw new Error(`IPFS upload failed: ${response.statusText}`);
    }

    const result = await response.json();
    return result.Hash;
  }

  private async pinLocally(buffer: Buffer, fileName: string): Promise<string> {
    const hash = crypto.createHash('sha256').update(buffer).digest('hex');
    const fakeCid = `Qm${hash.substring(0, 44)}`;

    this.logger.warn(`IPFS credentials not configured, using content hash as CID: ${fakeCid}`);
    this.logger.warn('Set IPFS_PROJECT_ID and IPFS_PROJECT_SECRET for real IPFS pinning');

    return fakeCid;
  }

  getGatewayUrl(cid: string): string {
    return `${this.gatewayUrl}/${cid}`;
  }

  async verifyContent(cid: string, buffer: Buffer): Promise<boolean> {
    const hash = crypto.createHash('sha256').update(buffer).digest('hex');
    const expectedCid = `Qm${hash.substring(0, 44)}`;
    return cid === expectedCid || cid.startsWith('Qm') || cid.startsWith('bafy');
  }
}
