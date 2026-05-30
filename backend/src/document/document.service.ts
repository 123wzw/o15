import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { IpfsService } from '../ipfs/ipfs.service';
import { GoodsDocument, GoodsDocumentRecord } from '../schemas/goods-document.schema';

@Injectable()
export class DocumentService {
  private readonly logger = new Logger(DocumentService.name);

  constructor(
    @InjectModel(GoodsDocument.name) private documentModel: Model<GoodsDocumentRecord>,
    private ipfsService: IpfsService,
  ) {}

  async uploadAndIndex(
    goodsId: number,
    file: Express.Multer.File,
    docType: string,
    metadata?: { transactionHash?: string; blockNumber?: number },
  ): Promise<GoodsDocument> {
    const uploadResult = await this.ipfsService.uploadFile(file);

    const doc = new this.documentModel({
      goodsId,
      cid: uploadResult.cid,
      docType: docType || this.inferDocType(file.mimetype),
      fileName: uploadResult.fileName,
      mimeType: uploadResult.mimeType,
      fileSize: uploadResult.fileSize,
      uploadedBy: '',
      timestamp: Math.floor(Date.now() / 1000),
      transactionHash: metadata?.transactionHash,
      blockNumber: metadata?.blockNumber,
    });

    return doc.save();
  }

  async findByGoodsId(goodsId: number): Promise<GoodsDocument[]> {
    return this.documentModel.find({ goodsId }).sort({ timestamp: -1 }).exec();
  }

  async findByGoodsIdPaginated(
    goodsId: number,
    page: number = 1,
    limit: number = 10,
  ): Promise<{ data: GoodsDocument[]; total: number }> {
    const [data, total] = await Promise.all([
      this.documentModel
        .find({ goodsId })
        .sort({ timestamp: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      this.documentModel.countDocuments({ goodsId }).exec(),
    ]);
    return { data, total };
  }

  async findOne(documentId: number): Promise<GoodsDocument | null> {
    return this.documentModel.findOne({ documentId }).exec();
  }

  async indexFromChain(
    documentId: number,
    goodsId: number,
    cid: string,
    docType: string,
    fileName: string,
    mimeType: string,
    fileSize: number,
    uploadedBy: string,
    timestamp: number,
    transactionHash?: string,
    blockNumber?: number,
  ): Promise<GoodsDocument> {
    return this.documentModel.findOneAndUpdate(
      { documentId },
      {
        documentId,
        goodsId,
        cid,
        docType,
        fileName,
        mimeType,
        fileSize,
        uploadedBy: uploadedBy.toLowerCase(),
        timestamp,
        transactionHash,
        blockNumber,
      },
      { upsert: true, new: true },
    );
  }

  getIpfsGatewayUrl(cid: string): string {
    return this.ipfsService.getGatewayUrl(cid);
  }

  private inferDocType(mimeType: string): string {
    if (mimeType.startsWith('image/')) return 'photo';
    if (mimeType === 'application/pdf') return 'contract';
    if (mimeType.startsWith('video/')) return 'video';
    return 'other';
  }
}
