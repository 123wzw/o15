import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';
import { FinanceApplication, FinanceApplicationSchema } from '../schemas/finance.schema';

@Module({
  imports: [
    MongooseModule.forFeature([{ name: FinanceApplication.name, schema: FinanceApplicationSchema }]),
  ],
  controllers: [FinanceController],
  providers: [FinanceService],
  exports: [FinanceService],
})
export class FinanceModule {}
