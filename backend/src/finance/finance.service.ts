import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { FinanceApplication, FinanceApplicationDocument } from '../schemas/finance.schema';

@Injectable()
export class FinanceService {
  constructor(@InjectModel(FinanceApplication.name) private financeModel: Model<FinanceApplicationDocument>) {}

  async findAll(query: any = {}): Promise<FinanceApplication[]> {
    const { applicant, lender, status, page = 1, limit = 10 } = query;
    const filter: any = {};
    
    if (applicant) filter.applicant = applicant.toLowerCase();
    if (lender) filter.lender = lender.toLowerCase();
    if (status) filter.status = status;

    return this.financeModel
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .exec();
  }

  async findOne(applicationId: number): Promise<FinanceApplication | null> {
    return this.financeModel.findOne({ applicationId }).exec();
  }

  async count(query: any = {}): Promise<number> {
    const { applicant, lender, status } = query;
    const filter: any = {};
    
    if (applicant) filter.applicant = applicant.toLowerCase();
    if (lender) filter.lender = lender.toLowerCase();
    if (status) filter.status = status;

    return this.financeModel.countDocuments(filter).exec();
  }
}
