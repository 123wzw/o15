import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Goods, GoodsDocument } from '../schemas/goods.schema';

@Injectable()
export class GoodsService {
  constructor(@InjectModel(Goods.name) private goodsModel: Model<GoodsDocument>) {}

  async findAll(query: any = {}): Promise<Goods[]> {
    const { owner, status, page = 1, limit = 10 } = query;
    const filter: any = {};
    
    if (owner) filter.currentOwner = owner.toLowerCase();
    if (status) filter.status = status;

    return this.goodsModel
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .exec();
  }

  async findOne(goodsId: number): Promise<Goods | null> {
    return this.goodsModel.findOne({ goodsId }).exec();
  }

  async getTransferHistory(goodsId: number): Promise<any[]> {
    const goods = await this.goodsModel.findOne({ goodsId }).exec();
    return goods ? goods.transferHistory : [];
  }

  async count(query: any = {}): Promise<number> {
    const { owner, status } = query;
    const filter: any = {};
    
    if (owner) filter.currentOwner = owner.toLowerCase();
    if (status) filter.status = status;

    return this.goodsModel.countDocuments(filter).exec();
  }
}
