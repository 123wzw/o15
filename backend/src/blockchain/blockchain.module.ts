import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { BlockchainService } from './blockchain.service';
import { BlockchainController } from './blockchain.controller';
import { Participant, ParticipantSchema } from '../schemas/participant.schema';
import { Goods, GoodsSchema } from '../schemas/goods.schema';
import { FinanceApplication, FinanceApplicationSchema } from '../schemas/finance.schema';
import { BlockchainSync, BlockchainSyncSchema } from '../schemas/blockchain-sync.schema';
import { FailedEvent, FailedEventSchema } from '../schemas/failed-event.schema';
import { GoodsDocument, GoodsDocumentSchema } from '../schemas/goods-document.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Participant.name, schema: ParticipantSchema },
      { name: Goods.name, schema: GoodsSchema },
      { name: FinanceApplication.name, schema: FinanceApplicationSchema },
      { name: BlockchainSync.name, schema: BlockchainSyncSchema },
      { name: FailedEvent.name, schema: FailedEventSchema },
      { name: GoodsDocument.name, schema: GoodsDocumentSchema },
    ]),
  ],
  controllers: [BlockchainController],
  providers: [BlockchainService],
  exports: [BlockchainService],
})
export class BlockchainModule {}
