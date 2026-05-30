import {
  Controller,
  Get,
  Post,
  Param,
  Query,
  UseInterceptors,
  UploadedFile,
  UploadedFiles,
  BadRequestException,
  Body,
} from '@nestjs/common';
import { FileInterceptor, FilesInterceptor } from '@nestjs/platform-express';
import { DocumentService } from './document.service';

@Controller('documents')
export class DocumentController {
  constructor(private readonly documentService: DocumentService) {}

  @Post('upload/:goodsId')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 50 * 1024 * 1024 } }))
  async uploadDocument(
    @Param('goodsId') goodsId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body('docType') docType: string,
  ) {
    if (!file) {
      throw new BadRequestException('No file provided');
    }

    const result = await this.documentService.uploadAndIndex(
      Number(goodsId),
      file,
      docType || 'other',
    );

    return {
      documentId: result.documentId,
      cid: result.cid,
      fileName: result.fileName,
      mimeType: result.mimeType,
      fileSize: result.fileSize,
      docType: result.docType,
      gatewayUrl: this.documentService.getIpfsGatewayUrl(result.cid),
    };
  }

  @Post('upload-batch/:goodsId')
  @UseInterceptors(FilesInterceptor('files', 5, { limits: { fileSize: 50 * 1024 * 1024 } }))
  async uploadDocuments(
    @Param('goodsId') goodsId: string,
    @UploadedFiles() files: Express.Multer.File[],
    @Body('docTypes') docTypes: string,
  ) {
    if (!files || files.length === 0) {
      throw new BadRequestException('No files provided');
    }

    const types = docTypes ? docTypes.split(',') : [];
    const results = [];

    for (let i = 0; i < files.length; i++) {
      const result = await this.documentService.uploadAndIndex(
        Number(goodsId),
        files[i],
        types[i] || 'other',
      );
      results.push({
        documentId: result.documentId,
        cid: result.cid,
        fileName: result.fileName,
        gatewayUrl: this.documentService.getIpfsGatewayUrl(result.cid),
      });
    }

    return { uploaded: results.length, documents: results };
  }

  @Get('goods/:goodsId')
  async getByGoodsId(
    @Param('goodsId') goodsId: string,
    @Query('page') page: string,
    @Query('limit') limit: string,
  ) {
    return this.documentService.findByGoodsIdPaginated(
      Number(goodsId),
      Number(page) || 1,
      Number(limit) || 10,
    );
  }

  @Get(':documentId')
  async getOne(@Param('documentId') documentId: string) {
    const doc = await this.documentService.findOne(Number(documentId));
    if (!doc) return null;
    return {
      ...doc.toObject(),
      gatewayUrl: this.documentService.getIpfsGatewayUrl(doc.cid),
    };
  }

  @Get(':cid/gateway-url')
  async getGatewayUrl(@Param('cid') cid: string) {
    return { url: this.documentService.getIpfsGatewayUrl(cid) };
  }
}
