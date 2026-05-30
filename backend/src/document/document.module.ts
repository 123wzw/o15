import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { DocumentController } from './document.controller';
import { DocumentService } from './document.service';
import { IpfsService } from '../ipfs/ipfs.service';
import { IpfsModule } from '../ipfs/ipfs.module';
import { GoodsDocument, GoodsDocumentSchema } from '../schemas/goods-document.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: GoodsDocument.name, schema: GoodsDocumentSchema },
    ]),
    IpfsModule,
  ],
  controllers: [DocumentController],
  providers: [DocumentService],
  exports: [DocumentService],
})
export class DocumentModule {}
