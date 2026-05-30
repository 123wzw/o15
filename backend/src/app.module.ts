import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { ScheduleModule } from '@nestjs/schedule';
import { BlockchainModule } from './blockchain/blockchain.module';
import { GoodsModule } from './goods/goods.module';
import { FinanceModule } from './finance/finance.module';
import { ParticipantModule } from './participant/participant.module';
import { DocumentModule } from './document/document.module';

@Module({
  imports: [
    MongooseModule.forRoot(process.env.MONGODB_URI || 'mongodb://localhost:27017/supply-chain'),
    ScheduleModule.forRoot(),
    BlockchainModule,
    GoodsModule,
    FinanceModule,
    ParticipantModule,
    DocumentModule,
  ],
})
export class AppModule {}
