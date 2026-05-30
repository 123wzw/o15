import { expect } from "chai";
import { ethers } from "hardhat";
import { SupplyChainFinance } from "../typechain-types";

describe("SupplyChainFinance - Gas Optimizations", function () {
  let supplyChain: SupplyChainFinance;
  let owner: any;
  let supplier: any;
  let distributor: any;
  let lender: any;

  beforeEach(async function () {
    [owner, supplier, distributor, lender] = await ethers.getSigners();

    const SupplyChainFactory = await ethers.getContractFactory("SupplyChainFinance");
    supplyChain = await SupplyChainFactory.deploy();
    await supplyChain.waitForDeployment();
  });

  describe("Gas Optimization Tests", function () {
    beforeEach(async function () {
      await supplyChain.connect(supplier).registerParticipant("Supplier A", "Manufacturer");
      await supplyChain.verifyParticipant(supplier.address);
      await supplyChain.connect(distributor).registerParticipant("Distributor B", "Distributor");
      await supplyChain.verifyParticipant(distributor.address);
    });

    it("should create goods with constant gas cost regardless of existing data", async function () {
      const gasCosts: number[] = [];

      for (let i = 0; i < 50; i++) {
        const tx = await supplyChain.connect(supplier).createGoods(
          `Product ${i}`,
          "Description",
          `BATCH-${i}`,
          100,
          "units",
          ethers.parseEther("1"),
          `ipfs://Qm${i}`
        );
        const receipt = await tx.wait();
        gasCosts.push(Number(receipt?.gasUsed || 0));
      }

      const firstCost = gasCosts[0];
      const lastCost = gasCosts[gasCosts.length - 1];
      const variance = Math.abs(firstCost - lastCost) / firstCost;

      console.log(`First create gas: ${firstCost}`);
      console.log(`Last create gas: ${lastCost}`);
      console.log(`Gas variance: ${(variance * 100).toFixed(2)}%`);

      expect(variance).to.be.lessThan(0.05);
    });

    it("should transfer goods with constant gas cost regardless of transfer history size", async function () {
      const tx = await supplyChain.connect(supplier).createGoods(
        "Test Product",
        "Description",
        "BATCH-001",
        100,
        "units",
        ethers.parseEther("1"),
        "ipfs://Qm..."
      );
      const receipt = await tx.wait();
      const event = receipt?.logs[0] as any;
      const goodsId = event.args[0];

      const gasCosts: number[] = [];
      let currentOwner = supplier;
      let nextOwner = distributor;

      for (let i = 0; i < 20; i++) {
        const transferTx = await supplyChain.connect(currentOwner).transferGoods(
          goodsId,
          nextOwner.address,
          `Location ${i}`,
          `Transfer ${i}`
        );
        const transferReceipt = await transferTx.wait();
        gasCosts.push(Number(transferReceipt?.gasUsed || 0));

        [currentOwner, nextOwner] = [nextOwner, currentOwner];
      }

      const firstCost = gasCosts[0];
      const lastCost = gasCosts[gasCosts.length - 1];
      const variance = Math.abs(firstCost - lastCost) / firstCost;

      console.log(`First transfer gas: ${firstCost}`);
      console.log(`Last transfer gas: ${lastCost}`);
      console.log(`Gas variance: ${(variance * 100).toFixed(2)}%`);

      expect(variance).to.be.lessThan(0.05);
    });

    it("should batch transfer multiple goods efficiently", async function () {
      const goodsIds: bigint[] = [];

      for (let i = 0; i < 10; i++) {
        const tx = await supplyChain.connect(supplier).createGoods(
          `Product ${i}`,
          "Description",
          `BATCH-${i}`,
          100,
          "units",
          ethers.parseEther("1"),
          `ipfs://Qm${i}`
        );
        const receipt = await tx.wait();
        const event = receipt?.logs[0] as any;
        goodsIds.push(event.args[0]);
      }

      const batchItems = goodsIds.map((id) => ({
        goodsId: id,
        to: distributor.address,
        location: "Warehouse",
        remark: "Batch transfer",
      }));

      const individualGasCosts: number[] = [];
      for (let i = 0; i < 5; i++) {
        const tx = await supplyChain.connect(supplier).transferGoods(
          goodsIds[i],
          distributor.address,
          "Warehouse",
          "Individual transfer"
        );
        const receipt = await tx.wait();
        individualGasCosts.push(Number(receipt?.gasUsed || 0));
      }

      const totalIndividualGas = individualGasCosts.reduce((a, b) => a + b, 0);
      console.log(`Total individual gas for 5 transfers: ${totalIndividualGas}`);
      console.log(`Average per transfer: ${Math.floor(totalIndividualGas / 5)}`);

      const remainingItems = batchItems.slice(5);
      const batchTx = await supplyChain.connect(supplier).batchTransferGoods(remainingItems);
      const batchReceipt = await batchTx.wait();
      const batchGas = Number(batchReceipt?.gasUsed || 0);

      console.log(`Batch gas for 5 transfers: ${batchGas}`);
      console.log(`Gas savings: ${totalIndividualGas - batchGas} (${((1 - batchGas / totalIndividualGas) * 100).toFixed(2)}%)`);

      expect(batchGas).to.be.lessThan(totalIndividualGas);
    });

    it("should query transfer history with pagination", async function () {
      const tx = await supplyChain.connect(supplier).createGoods(
        "Test Product",
        "Description",
        "BATCH-001",
        100,
        "units",
        ethers.parseEther("1"),
        "ipfs://Qm..."
      );
      const receipt = await tx.wait();
      const event = receipt?.logs[0] as any;
      const goodsId = event.args[0];

      for (let i = 0; i < 25; i++) {
        await supplyChain.connect(supplier).transferGoods(
          goodsId,
          distributor.address,
          `Location ${i}`,
          `Transfer ${i}`
        );
        await supplyChain.connect(distributor).transferGoods(
          goodsId,
          supplier.address,
          `Location ${i}`,
          `Transfer back ${i}`
        );
      }

      const transferCount = await supplyChain.transferCount(goodsId);
      expect(transferCount).to.equal(50);

      const pageSize = 10;
      const [page1, total1] = await supplyChain.getTransferHistory(goodsId, 0, pageSize);
      expect(page1.length).to.equal(pageSize);
      expect(total1).to.equal(50);

      const [page2, total2] = await supplyChain.getTransferHistory(goodsId, 10, pageSize);
      expect(page2.length).to.equal(pageSize);
      expect(total2).to.equal(50);

      const [lastPage, total3] = await supplyChain.getTransferHistory(goodsId, 45, pageSize);
      expect(lastPage.length).to.equal(5);
      expect(total3).to.equal(50);

      const page1Gas = await supplyChain.getTransferHistory.estimateGas(goodsId, 0, pageSize);
      const allRecordsGas = await supplyChain.getAllTransferRecords.estimateGas(goodsId);

      console.log(`Pagination query gas: ${page1Gas}`);
      console.log(`Full query gas: ${allRecordsGas}`);
      console.log(`Gas difference: ${allRecordsGas - page1Gas}`);
    });

    it("should query user goods with pagination", async function () {
      for (let i = 0; i < 35; i++) {
        await supplyChain.connect(supplier).createGoods(
          `Product ${i}`,
          "Description",
          `BATCH-${i}`,
          100,
          "units",
          ethers.parseEther("1"),
          `ipfs://Qm${i}`
        );
      }

      const userCount = await supplyChain.userGoodsCount(supplier.address);
      expect(userCount).to.equal(35);

      const pageSize = 10;
      const [page1, total1] = await supplyChain.getUserGoods(supplier.address, 0, pageSize);
      expect(page1.length).to.equal(pageSize);
      expect(total1).to.equal(35);

      const [lastPage, total2] = await supplyChain.getUserGoods(supplier.address, 30, pageSize);
      expect(lastPage.length).to.equal(5);
      expect(total2).to.equal(35);
    });
  });

  describe("Batch Transfer Validation", function () {
    beforeEach(async function () {
      await supplyChain.connect(supplier).registerParticipant("Supplier A", "Manufacturer");
      await supplyChain.verifyParticipant(supplier.address);
      await supplyChain.connect(distributor).registerParticipant("Distributor B", "Distributor");
      await supplyChain.verifyParticipant(distributor.address);
    });

    it("should reject batch transfer exceeding max size", async function () {
      const items = [];
      for (let i = 0; i < 11; i++) {
        items.push({
          goodsId: i,
          to: distributor.address,
          location: "Test",
          remark: "Test",
        });
      }

      await expect(supplyChain.connect(supplier).batchTransferGoods(items))
        .to.be.revertedWithCustomError(supplyChain, "BatchSizeExceeded");
    });

    it("should reject batch transfer with empty array", async function () {
      await expect(supplyChain.connect(supplier).batchTransferGoods([]))
        .to.be.revertedWithCustomError(supplyChain, "InvalidBatchItem");
    });

    it("should reject batch transfer with mixed recipients", async function () {
      const goodsIds: bigint[] = [];
      for (let i = 0; i < 3; i++) {
        const tx = await supplyChain.connect(supplier).createGoods(
          `Product ${i}`,
          "Description",
          `BATCH-${i}`,
          100,
          "units",
          ethers.parseEther("1"),
          `ipfs://Qm${i}`
        );
        const receipt = await tx.wait();
        const event = receipt?.logs[0] as any;
        goodsIds.push(event.args[0]);
      }

      const items = [
        { goodsId: goodsIds[0], to: distributor.address, location: "Test", remark: "Test" },
        { goodsId: goodsIds[1], to: lender.address, location: "Test", remark: "Test" },
        { goodsId: goodsIds[2], to: distributor.address, location: "Test", remark: "Test" },
      ];

      await expect(supplyChain.connect(supplier).batchTransferGoods(items))
        .to.be.revertedWithCustomError(supplyChain, "InvalidBatchItem");
    });

    it("should reject batch transfer for non-owned goods", async function () {
      const tx = await supplyChain.connect(supplier).createGoods(
        "Product",
        "Description",
        "BATCH-001",
        100,
        "units",
        ethers.parseEther("1"),
        "ipfs://Qm..."
      );
      const receipt = await tx.wait();
      const event = receipt?.logs[0] as any;
      const goodsId = event.args[0];

      await supplyChain.connect(lender).registerParticipant("Lender", "Finance");
      await supplyChain.verifyParticipant(lender.address);

      const items = [
        { goodsId: goodsId, to: distributor.address, location: "Test", remark: "Test" },
      ];

      await expect(supplyChain.connect(lender).batchTransferGoods(items))
        .to.be.revertedWithCustomError(supplyChain, "Unauthorized");
    });

    it("should emit GoodsBatchTransferred event", async function () {
      const goodsIds: bigint[] = [];
      for (let i = 0; i < 3; i++) {
        const tx = await supplyChain.connect(supplier).createGoods(
          `Product ${i}`,
          "Description",
          `BATCH-${i}`,
          100,
          "units",
          ethers.parseEther("1"),
          `ipfs://Qm${i}`
        );
        const receipt = await tx.wait();
        const event = receipt?.logs[0] as any;
        goodsIds.push(event.args[0]);
      }

      const items = goodsIds.map((id) => ({
        goodsId: id,
        to: distributor.address,
        location: "Warehouse",
        remark: "Batch transfer",
      }));

      const tx = await supplyChain.connect(supplier).batchTransferGoods(items);
      const receipt = await tx.wait();

      const batchEvent = receipt?.logs.find(
        (log: any) => log.fragment?.name === "GoodsBatchTransferred"
      ) as any;

      expect(batchEvent).to.exist;
      expect(batchEvent.args[0]).to.equal(3);
      expect(batchEvent.args[2]).to.equal(distributor.address);
    });
  });

  describe("Pagination Validation", function () {
    it("should reject pagination with zero limit", async function () {
      await expect(supplyChain.getTransferHistory(1, 0, 0))
        .to.be.revertedWithCustomError(supplyChain, "InvalidPaginationParams");

      await expect(supplyChain.getUserGoods(supplier.address, 0, 0))
        .to.be.revertedWithCustomError(supplyChain, "InvalidPaginationParams");
    });

    it("should return empty array when offset exceeds total", async function () {
      const tx = await supplyChain.connect(supplier).registerParticipant("Supplier", "Manufacturer");
      await supplyChain.verifyParticipant(supplier.address);

      const goodsTx = await supplyChain.connect(supplier).createGoods(
        "Product",
        "Description",
        "BATCH-001",
        100,
        "units",
        ethers.parseEther("1"),
        "ipfs://Qm..."
      );
      const goodsReceipt = await goodsTx.wait();
      const event = goodsReceipt?.logs[0] as any;
      const goodsId = event.args[0];

      const [records, total] = await supplyChain.getTransferHistory(goodsId, 100, 10);
      expect(records.length).to.equal(0);
      expect(total).to.equal(0);
    });
  });
});
