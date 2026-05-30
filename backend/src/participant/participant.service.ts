import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Participant, ParticipantDocument } from '../schemas/participant.schema';

@Injectable()
export class ParticipantService {
  constructor(@InjectModel(Participant.name) private participantModel: Model<ParticipantDocument>) {}

  async findAll(query: any = {}): Promise<Participant[]> {
    const { verified, page = 1, limit = 10 } = query;
    const filter: any = {};
    
    if (verified !== undefined) filter.isVerified = verified === 'true';

    return this.participantModel
      .find(filter)
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(Number(limit))
      .exec();
  }

  async findOne(account: string): Promise<Participant | null> {
    return this.participantModel.findOne({ account: account.toLowerCase() }).exec();
  }

  async count(query: any = {}): Promise<number> {
    const { verified } = query;
    const filter: any = {};
    
    if (verified !== undefined) filter.isVerified = verified === 'true';

    return this.participantModel.countDocuments(filter).exec();
  }
}
