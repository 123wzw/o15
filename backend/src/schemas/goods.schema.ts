import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type GoodsDocument = Goods & Document;

@Schema()
export class TransferRecord {
  @Prop({ required: true })
  id: number;

  @Prop({ required: true })
  from: string;

  @Prop({ required: true })
  to: string;

  @Prop({ required: true })
  timestamp: number;

  @Prop()
  location: string;

  @Prop()
  remark: string;
}

@Schema({ timestamps: true })
export class Goods {
  @Prop({ required: true, unique: true, index: true })
  goodsId: number;

  @Prop({ required: true })
  name: string;

  @Prop()
  description: string;

  @Prop()
  batchNumber: string;

  @Prop({ required: true })
  quantity: number;

  @Prop({ required: true })
  unit: string;

  @Prop({ required: true })
  value: string;

  @Prop({ required: true, index: true })
  currentOwner: string;

  @Prop({ required: true, enum: ['Created', 'InTransit', 'Delivered', 'Financed'] })
  status: string;

  @Prop()
  ipfsHash: string;

  @Prop({ type: [TransferRecord], default: [] })
  transferHistory: TransferRecord[];

  @Prop({ required: true })
  createdAt: number;

  @Prop({ required: true })
  updatedAt: number;

  @Prop()
  transactionHash: string;

  @Prop()
  blockNumber: number;
}

export const GoodsSchema = SchemaFactory.createForClass(Goods);
