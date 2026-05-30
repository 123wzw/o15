import { Controller, Get, Param, Query } from '@nestjs/common';
import { FinanceService } from './finance.service';

@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get()
  async findAll(@Query() query: any) {
    const [data, total] = await Promise.all([
      this.financeService.findAll(query),
      this.financeService.count(query),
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
    return this.financeService.findOne(Number(id));
  }
}
