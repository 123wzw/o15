import { Controller, Get, Param, Query } from '@nestjs/common';
import { ParticipantService } from './participant.service';

@Controller('participants')
export class ParticipantController {
  constructor(private readonly participantService: ParticipantService) {}

  @Get()
  async findAll(@Query() query: any) {
    const [data, total] = await Promise.all([
      this.participantService.findAll(query),
      this.participantService.count(query),
    ]);
    return {
      data,
      total,
      page: Number(query.page) || 1,
      limit: Number(query.limit) || 10,
    };
  }

  @Get(':account')
  async findOne(@Param('account') account: string) {
    return this.participantService.findOne(account);
  }
}
