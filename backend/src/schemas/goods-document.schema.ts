import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type GoodsDocumentRecord = GoodsDocument & Document;

@Schema({ timestamps: true })
export class GoodsDocument {
  @Prop({ required: true, unique: true })
  documentId: number;

  @Prop({ required: true, index: true })
  goodsId: number;

  @Prop({ required: true })
  cid: string;

  @Prop({ required: true })
  docType: string;

  @Prop({ required: true })
  fileName: string;

  @Prop({ required: true })
  mimeType: string;

  @Prop({ required: true })
  fileSize: number;

  @Prop({ required: true })
  uploadedBy: string;

  @Prop({ required: true })
  timestamp: number;

  @Prop()
  transactionHash: string;

  @Prop()
  blockNumber: number;
}

export const GoodsDocumentSchema = SchemaFactory.createForClass(GoodsDocument);
