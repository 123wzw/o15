import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type ParticipantDocument = Participant & Document;

@Schema({ timestamps: true })
export class Participant {
  @Prop({ required: true, unique: true, index: true })
  account: string;

  @Prop({ required: true })
  name: string;

  @Prop({ required: true })
  role: string;

  @Prop({ required: true, default: false })
  isVerified: boolean;

  @Prop({ required: true })
  createdAt: number;

  @Prop()
  verifiedAt: number;

  @Prop()
  transactionHash: string;

  @Prop()
  blockNumber: number;
}

export const ParticipantSchema = SchemaFactory.createForClass(Participant);
