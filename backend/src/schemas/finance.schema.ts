import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { Document } from 'mongoose';

export type FinanceApplicationDocument = FinanceApplication & Document;

@Schema({ timestamps: true })
export class FinanceApplication {
  @Prop({ required: true, unique: true, index: true })
  applicationId: number;

  @Prop({ required: true, index: true })
  goodsId: number;

  @Prop({ required: true, index: true })
  applicant: string;

  @Prop({ required: true })
  amount: string;

  @Prop({ required: true })
  interestRate: number;

  @Prop({ required: true })
  termDays: number;

  @Prop({ required: true, enum: ['Pending', 'Approved', 'Rejected', 'Repaid'] })
  status: string;

  @Prop()
  lender: string;

  @Prop({ required: true })
  createdAt: number;

  @Prop()
  approvedAt: number;

  @Prop()
  repaidAt: number;

  @Prop()
  transactionHash: string;

  @Prop()
  blockNumber: number;
}

export const FinanceApplicationSchema = SchemaFactory.createForClass(FinanceApplication);
