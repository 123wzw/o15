import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type FailedEventDocument = FailedEvent & Document;

@Schema({ timestamps: true })
export class FailedEvent {
  @Prop({ required: true, unique: true })
  eventId: string;

  @Prop({ required: true })
  eventName: string;

  @Prop({ required: true, type: Object })
  eventData: Record<string, any>;

  @Prop({ required: true })
  transactionHash: string;

  @Prop({ required: true })
  blockNumber: number;

  @Prop({ required: true, default: 0 })
  retryCount: number;

  @Prop({ required: true, default: 'pending' })
  status: 'pending' | 'retrying' | 'failed' | 'resolved';

  @Prop()
  lastError: string;

  @Prop()
  nextRetryAt: Date;

  @Prop({ type: [String], default: [] })
  errorHistory: string[];

  @Prop()
  resolvedAt: Date;
}

export const FailedEventSchema = SchemaFactory.createForClass(FailedEvent);
