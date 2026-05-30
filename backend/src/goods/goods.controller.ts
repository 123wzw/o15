import { Controller, Get, Param, Query } from '@nestjs/common';
import { GoodsService } from './goods.service';

@Controller('goods')
export class GoodsController {
  constructor(private readonly goodsService: GoodsService) {}

  @Get()
  async findAll(@Query() query: any) {
    const [data, total] = await Promise.all([
      this.goodsService.findAll(query),
      this.goodsService.count(query),
    ]);
    return {
      data,
      total,
      page: Number(query.page) || 1,
      limit: Number(query.limit) || 10,
    };
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.goodsService.findOne(Number(id));
  }

  @Get(':id/history')
  async getTransferHistory(@Param('id') id: string) {
    return this.goodsService.getTransferHistory(Number(id));
  }
}
