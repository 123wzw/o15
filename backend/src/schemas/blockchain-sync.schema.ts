import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type BlockchainSyncDocument = BlockchainSync & Document;

@Schema({ timestamps: true })
export class BlockchainSync {
  @Prop({ required: true, unique: true, default: 'main' })
  id: string;

  @Prop({ required: true, default: 0 })
  lastProcessedBlock: number;

  @Prop({ required: true, default: 0 })
  lastFinalizedBlock: number;

  @Prop({ default: 0 })
  retryCount: number;

  @Prop()
  lastError: string;

  @Prop()
  lastSyncTime: Date;

  @Prop({ type: Object, default: {} })
  stats: {
    totalEventsProcessed: number;
    totalEventsFailed: number;
    lastEventTime: Date;
  };
}

export const BlockchainSyncSchema = SchemaFactory.createForClass(BlockchainSync);
