import { Injectable, OnModuleInit, Logger } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Cron, CronExpression } from '@nestjs/schedule';
import { Model } from 'mongoose';
import { ethers, BrowserProvider, JsonRpcProvider } from 'ethers';
import { Participant, ParticipantDocument } from '../schemas/participant.schema';
import { Goods, GoodsDocument } from '../schemas/goods.schema';
import { FinanceApplication, FinanceApplicationDocument } from '../schemas/finance.schema';
import { BlockchainSync, BlockchainSyncDocument } from '../schemas/blockchain-sync.schema';
import { FailedEvent, FailedEventDocument } from '../schemas/failed-event.schema';
import { GoodsDocument as GoodsDocumentRecord, GoodsDocumentDocument } from '../schemas/goods-document.schema';

const CONTRACT_ABI = [
  'event ParticipantRegistered(address indexed account, string name, string role)',
  'event ParticipantVerified(address indexed account)',
  'event GoodsCreated(uint256 indexed goodsId, string name, address indexed owner)',
  'event GoodsTransferred(uint256 indexed goodsId, address indexed from, address indexed to, uint256 timestamp)',
  'event GoodsBatchTransferred(uint256 batchSize, uint256 indexed from, address indexed to)',
  'event FinanceApplied(uint256 indexed applicationId, uint256 indexed goodsId, address indexed applicant, uint256 amount)',
  'event FinanceApproved(uint256 indexed applicationId, address indexed lender)',
  'event FinanceRejected(uint256 indexed applicationId)',
  'event FinanceRepaid(uint256 indexed applicationId)',
  'event DocumentAdded(uint256 indexed documentId, uint256 indexed goodsId, string cid, string docType, address indexed uploadedBy)',
  'event DocumentsBatchAdded(uint256 goodsId, uint256 count)',
  'function participants(address) view returns (address, string, string, bool, uint256)',
  'function goods(uint256) view returns (uint256, string, string, string, uint256, string, uint256, address, uint8, string, uint256, uint256)',
  'function getTransferHistory(uint256, uint256, uint256) view returns (tuple(uint256, uint256, address, address, uint256, string, string)[], uint256)',
  'function getAllTransferRecords(uint256) view returns (tuple(uint256, uint256, address, address, uint256, string, string)[])',
  'function financeApplications(uint256) view returns (uint256, uint256, address, uint256, uint256, uint256, uint8, address, uint256, uint256, uint256)',
  'function getGoodsDocuments(uint256, uint256, uint256) view returns (tuple(uint256, uint256, string, string, string, string, uint256, address, uint256)[], uint256)'
];

const GOODS_STATUS = ['Created', 'InTransit', 'Delivered', 'Financed'];
const FINANCE_STATUS = ['Pending', 'Approved', 'Rejected', 'Repaid'];

const BLOCK_CONFIRMATIONS = parseInt(process.env.BLOCK_CONFIRMATIONS || '6');
const MAX_RETRIES = parseInt(process.env.MAX_RETRIES || '5');
const RETRY_DELAY_BASE = parseInt(process.env.RETRY_DELAY_BASE || '1000');
const EVENT_BATCH_SIZE = parseInt(process.env.EVENT_BATCH_SIZE || '100');

interface PendingEvent {
  event: ethers.EventLog;
  blockNumber: number;
  eventName: string;
  eventData: Record<string, any>;
  addedAt: number;
}

@Injectable()
export class BlockchainService implements OnModuleInit {
  private readonly logger = new Logger(BlockchainService.name);
  private provider: ethers.JsonRpcProvider;
  private contract: ethers.Contract;
  private pendingEvents: Map<string, PendingEvent> = new Map();
  private isRunning = false;

  constructor(
    @InjectModel(Participant.name) private participantModel: Model<ParticipantDocument>,
    @InjectModel(Goods.name) private goodsModel: Model<GoodsDocument>,
    @InjectModel(FinanceApplication.name) private financeModel: Model<FinanceApplicationDocument>,
    @InjectModel(BlockchainSync.name) private syncModel: Model<BlockchainSyncDocument>,
    @InjectModel(FailedEvent.name) private failedEventModel: Model<FailedEventDocument>,
    @InjectModel(GoodsDocumentRecord.name) private goodsDocumentModel: Model<GoodsDocumentDocument>,
  ) {}

  async onModuleInit() {
    const rpcUrl = process.env.RPC_URL || 'http://127.0.0.1:8545';
    const contractAddress = process.env.CONTRACT_ADDRESS;

    if (!contractAddress) {
      this.logger.warn('CONTRACT_ADDRESS not set, skipping blockchain listener initialization');
      return;
    }

    this.provider = new ethers.JsonRpcProvider(rpcUrl);
    this.contract = new ethers.Contract(contractAddress, CONTRACT_ABI, this.provider);

    await this.initializeSyncState();
    this.setupEventListeners();
    this.startBlockConfirmationMonitor();
    
    this.logger.log(`Blockchain event listener initialized with ${BLOCK_CONFIRMATIONS} block confirmations`);
  }

  private async initializeSyncState() {
    let syncState = await this.syncModel.findOne({ id: 'main' });
    if (!syncState) {
      const currentBlock = await this.provider.getBlockNumber();
      syncState = new this.syncModel({
        id: 'main',
        lastProcessedBlock: currentBlock,
        lastFinalizedBlock: currentBlock,
        stats: {
          totalEventsProcessed: 0,
          totalEventsFailed: 0,
          lastEventTime: null,
        },
      });
      await syncState.save();
      this.logger.log(`Initialized sync state at block ${currentBlock}`);
    } else {
      this.logger.log(`Resuming from block ${syncState.lastProcessedBlock}`);
      await this.backfillMissingEvents(syncState.lastProcessedBlock);
    }
  }

  private setupEventListeners() {
    this.contract.on('*', (event: ethers.EventLog) => {
      this.handleIncomingEvent(event);
    });

    this.provider.on('block', (blockNumber) => {
      this.onNewBlock(blockNumber);
    });

    this.logger.log('Event listeners setup complete');
  }

  private handleIncomingEvent(event: ethers.EventLog) {
    try {
      const eventId = `${event.transactionHash}-${event.logIndex}`;
      const eventName = event.fragment.name;
      const eventData = this.parseEventData(event);

      this.logger.log(`Received event: ${eventName} at block ${event.blockNumber}, tx: ${event.transactionHash.slice(0, 16)}...`);

      const pendingEvent: PendingEvent = {
        event,
        blockNumber: event.blockNumber,
        eventName,
        eventData,
        addedAt: Date.now(),
      };

      this.pendingEvents.set(eventId, pendingEvent);
    } catch (error) {
      this.logger.error('Error handling incoming event:', error);
    }
  }

  private parseEventData(event: ethers.EventLog): Record<string, any> {
    const data: Record<string, any> = {};
    event.fragment.inputs.forEach((input, index) => {
      data[input.name] = event.args[index];
    });
    return data;
  }

  private async onNewBlock(blockNumber: number) {
    if (this.isRunning) return;
    this.isRunning = true;

    try {
      const finalizedBlock = blockNumber - BLOCK_CONFIRMATIONS;
      if (finalizedBlock < 0) return;

      await this.processConfirmedEvents(finalizedBlock);
      await this.updateSyncState(finalizedBlock);
    } catch (error) {
      this.logger.error('Error processing new block:', error);
    } finally {
      this.isRunning = false;
    }
  }

  private async processConfirmedEvents(finalizedBlock: number) {
    const eventsToProcess: PendingEvent[] = [];
    
    for (const [eventId, pendingEvent] of this.pendingEvents.entries()) {
      if (pendingEvent.blockNumber <= finalizedBlock) {
        eventsToProcess.push(pendingEvent);
        this.pendingEvents.delete(eventId);
      }
    }

    for (const pendingEvent of eventsToProcess) {
      await this.processEventWithRetry(pendingEvent);
    }

    if (eventsToProcess.length > 0) {
      this.logger.log(`Processed ${eventsToProcess.length} confirmed events up to block ${finalizedBlock}`);
    }
  }

  private async processEventWithRetry(pendingEvent: PendingEvent) {
    const { event, eventName, eventData } = pendingEvent;
    const eventId = `${event.transactionHash}-${event.logIndex}`;

    let lastError: Error;

    for (let attempt = 0; attempt < MAX_RETRIES; attempt++) {
      try {
        await this.processEvent(eventName, eventData, event);
        await this.updateStats(true);
        return;
      } catch (error) {
        lastError = error as Error;
        this.logger.warn(`Attempt ${attempt + 1}/${MAX_RETRIES} failed for event ${eventName}: ${error.message}`);
        
        if (attempt < MAX_RETRIES - 1) {
          const delay = RETRY_DELAY_BASE * Math.pow(2, attempt);
          await this.sleep(delay);
        }
      }
    }

    this.logger.error(`Event ${eventName} failed after ${MAX_RETRIES} attempts, moving to dead letter queue`);
    await this.saveFailedEvent(eventId, eventName, eventData, event, lastError);
    await this.updateStats(false);
  }

  private async processEvent(eventName: string, eventData: Record<string, any>, event: ethers.EventLog) {
    switch (eventName) {
      case 'ParticipantRegistered':
        await this.indexParticipant(eventData.account, event);
        break;
      case 'ParticipantVerified':
        await this.updateParticipantVerification(eventData.account, event);
        break;
      case 'GoodsCreated':
        await this.indexGoods(eventData.goodsId, event);
        break;
      case 'GoodsTransferred':
        await this.indexGoods(eventData.goodsId, event);
        break;
      case 'GoodsBatchTransferred':
        this.logger.log(`Batch transfer completed: ${eventData.batchSize} items from ${eventData.from} to ${eventData.to}`);
        break;
      case 'FinanceApplied':
        await this.indexFinanceApplication(eventData.applicationId, event);
        break;
      case 'FinanceApproved':
      case 'FinanceRejected':
      case 'FinanceRepaid':
        await this.indexFinanceApplication(eventData.applicationId, event);
        break;
      case 'DocumentAdded':
        await this.indexDocument(eventData.goodsId, event);
        break;
      case 'DocumentsBatchAdded':
        await this.indexAllDocumentsForGoods(eventData.goodsId, event);
        break;
      default:
        this.logger.warn(`Unknown event type: ${eventName}`);
    }
  }

  private async saveFailedEvent(
    eventId: string,
    eventName: string,
    eventData: Record<string, any>,
    event: ethers.EventLog,
    error: Error
  ) {
    const nextRetryAt = new Date(Date.now() + RETRY_DELAY_BASE * Math.pow(2, MAX_RETRIES));
    
    await this.failedEventModel.findOneAndUpdate(
      { eventId },
      {
        eventId,
        eventName,
        eventData,
        transactionHash: event.transactionHash,
        blockNumber: event.blockNumber,
        status: 'failed',
        lastError: error.message,
        nextRetryAt,
        $push: { errorHistory: error.message },
        $inc: { retryCount: 1 },
      },
      { upsert: true }
    );
  }

  private async indexParticipant(account: string, event: ethers.EventLog) {
    try {
      const participantData = await this.contract.participants(account);
      
      await this.participantModel.findOneAndUpdate(
        { account: account.toLowerCase() },
        {
          account: account.toLowerCase(),
          name: participantData[1],
          role: participantData[2],
          isVerified: participantData[3],
          createdAt: Number(participantData[4]),
          transactionHash: event.transactionHash,
          blockNumber: event.blockNumber,
        },
        { upsert: true }
      );
      
      this.logger.log(`Indexed participant: ${account.toLowerCase()}`);
    } catch (error) {
      this.logger.error(`Error indexing participant ${account}:`, error);
      throw error;
    }
  }

  private async updateParticipantVerification(account: string, event: ethers.EventLog) {
    try {
      await this.participantModel.findOneAndUpdate(
        { account: account.toLowerCase() },
        {
          isVerified: true,
          verifiedAt: Date.now(),
          transactionHash: event.transactionHash,
          blockNumber: event.blockNumber,
        },
        { upsert: true }
      );
      
      this.logger.log(`Verified participant: ${account.toLowerCase()}`);
    } catch (error) {
      this.logger.error(`Error updating participant verification ${account}:`, error);
      throw error;
    }
  }

  private async indexGoods(goodsId: bigint, event: ethers.EventLog) {
    try {
      const goodsData = await this.contract.goods(goodsId);
      const transferHistory = await this.contract.getAllTransferRecords(goodsId);
      
      await this.goodsModel.findOneAndUpdate(
        { goodsId: Number(goodsId) },
        {
          goodsId: Number(goodsId),
          name: goodsData[1],
          description: goodsData[2],
          batchNumber: goodsData[3],
          quantity: Number(goodsData[4]),
          unit: goodsData[5],
          value: goodsData[6].toString(),
          currentOwner: goodsData[7].toLowerCase(),
          status: GOODS_STATUS[goodsData[8]],
          ipfsHash: goodsData[9],
          createdAt: Number(goodsData[10]),
          updatedAt: Number(goodsData[11]),
          transferHistory: transferHistory.map((t: any) => ({
            id: Number(t[0]),
            from: t[2].toLowerCase(),
            to: t[3].toLowerCase(),
            timestamp: Number(t[4]),
            location: t[5],
            remark: t[6],
          })),
          transactionHash: event.transactionHash,
          blockNumber: event.blockNumber,
        },
        { upsert: true }
      );
      
      this.logger.log(`Indexed goods #${goodsId}`);
    } catch (error) {
      this.logger.error(`Error indexing goods ${goodsId}:`, error);
      throw error;
    }
  }

  private async indexFinanceApplication(applicationId: bigint, event: ethers.EventLog) {
    try {
      const appData = await this.contract.financeApplications(applicationId);
      
      await this.financeModel.findOneAndUpdate(
        { applicationId: Number(applicationId) },
        {
          applicationId: Number(applicationId),
          goodsId: Number(appData[1]),
          applicant: appData[2].toLowerCase(),
          amount: appData[3].toString(),
          interestRate: Number(appData[4]),
          termDays: Number(appData[5]),
          status: FINANCE_STATUS[appData[6]],
          lender: appData[7] ? appData[7].toLowerCase() : null,
          createdAt: Number(appData[8]),
          approvedAt: appData[9] ? Number(appData[9]) : null,
          repaidAt: appData[10] ? Number(appData[10]) : null,
          transactionHash: event.transactionHash,
          blockNumber: event.blockNumber,
        },
        { upsert: true }
      );
      
      this.logger.log(`Indexed finance application #${applicationId}`);
    } catch (error) {
      this.logger.error(`Error indexing finance application ${applicationId}:`, error);
      throw error;
    }
  }

  private async indexDocument(goodsId: bigint, event: ethers.EventLog) {
    try {
      const [documents, total] = await this.contract.getGoodsDocuments(goodsId, 0, 50);
      
      for (const doc of documents) {
        await this.goodsDocumentModel.findOneAndUpdate(
          { documentId: Number(doc[0]) },
          {
            documentId: Number(doc[0]),
            goodsId: Number(doc[1]),
            cid: doc[2],
            docType: doc[3],
            fileName: doc[4],
            mimeType: doc[5],
            fileSize: Number(doc[6]),
            uploadedBy: doc[7].toLowerCase(),
            timestamp: Number(doc[8]),
            transactionHash: event.transactionHash,
            blockNumber: event.blockNumber,
          },
          { upsert: true }
        );
      }
      
      this.logger.log(`Indexed ${documents.length} documents for goods #${goodsId}`);
    } catch (error) {
      this.logger.error(`Error indexing documents for goods ${goodsId}:`, error);
      throw error;
    }
  }

  private async indexAllDocumentsForGoods(goodsId: bigint, event: ethers.EventLog) {
    await this.indexDocument(goodsId, event);
  }

  private async backfillMissingEvents(fromBlock: number) {
    try {
      const currentBlock = await this.provider.getBlockNumber();
      const toBlock = currentBlock - BLOCK_CONFIRMATIONS;
      
      if (fromBlock >= toBlock) {
        this.logger.log('No missing events to backfill');
        return;
      }

      this.logger.log(`Backfilling events from block ${fromBlock} to ${toBlock}`);
      
      for (let startBlock = fromBlock; startBlock <= toBlock; startBlock += EVENT_BATCH_SIZE) {
        const endBlock = Math.min(startBlock + EVENT_BATCH_SIZE - 1, toBlock);
        
        try {
          const events = await this.contract.queryFilter('*', startBlock, endBlock);
          
          for (const event of events as ethers.EventLog[]) {
            const eventData = this.parseEventData(event);
            await this.processEvent(event.fragment.name, eventData, event);
            await this.updateStats(true);
          }
          
          this.logger.log(`Backfilled blocks ${startBlock}-${endBlock}, ${events.length} events`);
        } catch (error) {
          this.logger.error(`Error backfilling blocks ${startBlock}-${endBlock}:`, error);
          await this.sleep(5000);
        }
        
        await this.sleep(100);
      }
      
      this.logger.log('Backfill complete');
    } catch (error) {
      this.logger.error('Error during backfill:', error);
    }
  }

  private startBlockConfirmationMonitor() {
    setInterval(async () => {
      try {
        if (this.pendingEvents.size > 0) {
          const currentBlock = await this.provider.getBlockNumber();
          const finalizedBlock = currentBlock - BLOCK_CONFIRMATIONS;
          await this.processConfirmedEvents(finalizedBlock);
        }
      } catch (error) {
        this.logger.error('Error in block confirmation monitor:', error);
      }
    }, 15000);
  }

  @Cron(CronExpression.EVERY_10_MINUTES)
  async retryFailedEvents() {
    this.logger.log('Starting failed event retry job');
    
    const failedEvents = await this.failedEventModel.find({
      status: 'failed',
      nextRetryAt: { $lte: new Date() },
      retryCount: { $lt: MAX_RETRIES * 2 },
    }).limit(10);

    for (const failedEvent of failedEvents) {
      try {
        this.logger.log(`Retrying event ${failedEvent.eventId} (attempt ${failedEvent.retryCount + 1})`);
        
        await this.failedEventModel.findOneAndUpdate(
          { eventId: failedEvent.eventId },
          { status: 'retrying' }
        );

        const mockEvent: ethers.EventLog = {
          transactionHash: failedEvent.transactionHash,
          blockNumber: failedEvent.blockNumber,
          logIndex: 0,
          fragment: { name: failedEvent.eventName, inputs: [] } as any,
          args: [],
          getBlock: async () => ({}),
          getTransaction: async () => ({}),
          getTransactionReceipt: async () => ({}),
          removed: false,
          address: '',
          data: '',
          topics: [],
          index: 0,
          transactionIndex: 0,
        };

        await this.processEvent(failedEvent.eventName, failedEvent.eventData, mockEvent);
        
        await this.failedEventModel.findOneAndUpdate(
          { eventId: failedEvent.eventId },
          {
            status: 'resolved',
            resolvedAt: new Date(),
            $inc: { retryCount: 1 },
          }
        );
        
        this.logger.log(`Successfully retried event ${failedEvent.eventId}`);
      } catch (error) {
        this.logger.error(`Failed to retry event ${failedEvent.eventId}:`, error);
        
        const nextRetryAt = new Date(Date.now() + RETRY_DELAY_BASE * Math.pow(2, failedEvent.retryCount));
        
        await this.failedEventModel.findOneAndUpdate(
          { eventId: failedEvent.eventId },
          {
            status: 'failed',
            lastError: error.message,
            nextRetryAt,
            $push: { errorHistory: error.message },
            $inc: { retryCount: 1 },
          }
        );
      }
    }
    
    this.logger.log(`Failed event retry job complete, processed ${failedEvents.length} events`);
  }

  @Cron(CronExpression.EVERY_30_MINUTES)
  async healthCheck() {
    try {
      const currentBlock = await this.provider.getBlockNumber();
      const syncState = await this.syncModel.findOne({ id: 'main' });
      
      if (syncState) {
        const lag = currentBlock - syncState.lastProcessedBlock;
        this.logger.log(`Sync health: current=${currentBlock}, processed=${syncState.lastProcessedBlock}, lag=${lag} blocks`);
        
        if (lag > BLOCK_CONFIRMATIONS * 2) {
          this.logger.warn(`Sync lag (${lag} blocks) exceeds threshold, triggering backfill`);
          await this.backfillMissingEvents(syncState.lastProcessedBlock);
        }
      }
    } catch (error) {
      this.logger.error('Health check failed:', error);
    }
  }

  private async updateSyncState(finalizedBlock: number) {
    await this.syncModel.findOneAndUpdate(
      { id: 'main' },
      {
        lastFinalizedBlock: finalizedBlock,
        lastProcessedBlock: Math.max(finalizedBlock, 0),
        lastSyncTime: new Date(),
        $inc: { retryCount: 1 },
      }
    );
  }

  private async updateStats(success: boolean) {
    await this.syncModel.findOneAndUpdate(
      { id: 'main' },
      {
        'stats.lastEventTime': new Date(),
        $inc: success ? { 'stats.totalEventsProcessed': 1 } : { 'stats.totalEventsFailed': 1 },
      }
    );
  }

  private sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  async getSyncStatus(): Promise<any> {
    const syncState = await this.syncModel.findOne({ id: 'main' });
    const currentBlock = await this.provider.getBlockNumber();
    const pendingCount = this.pendingEvents.size;
    const failedCount = await this.failedEventModel.countDocuments({ status: 'failed' });

    return {
      currentBlock,
      lastProcessedBlock: syncState?.lastProcessedBlock || 0,
      lastFinalizedBlock: syncState?.lastFinalizedBlock || 0,
      lag: currentBlock - (syncState?.lastProcessedBlock || 0),
      pendingEvents: pendingCount,
      failedEvents: failedCount,
      stats: syncState?.stats,
      blockConfirmations: BLOCK_CONFIRMATIONS,
    };
  }
}
