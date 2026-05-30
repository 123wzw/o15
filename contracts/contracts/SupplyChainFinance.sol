// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/access/Ownable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

contract SupplyChainFinance is Ownable {
    using Counters for Counters.Counter;

    enum GoodsStatus {
        Created,
        InTransit,
        Delivered,
        Financed
    }

    enum FinanceStatus {
        Pending,
        Approved,
        Rejected,
        Repaid
    }

    struct Participant {
        address account;
        string name;
        string role;
        bool isVerified;
        uint256 createdAt;
    }

    struct Goods {
        uint256 id;
        string name;
        string description;
        string batchNumber;
        uint256 quantity;
        string unit;
        uint256 value;
        address currentOwner;
        GoodsStatus status;
        string ipfsHash;
        uint256 createdAt;
        uint256 updatedAt;
    }

    struct TransferRecord {
        uint256 id;
        uint256 goodsId;
        address from;
        address to;
        uint256 timestamp;
        string location;
        string remark;
    }

    struct FinanceApplication {
        uint256 id;
        uint256 goodsId;
        address applicant;
        uint256 amount;
        uint256 interestRate;
        uint256 termDays;
        FinanceStatus status;
        address lender;
        uint256 createdAt;
        uint256 approvedAt;
        uint256 repaidAt;
    }

    struct TransferBatchItem {
        uint256 goodsId;
        address to;
        string location;
        string remark;
    }

    struct Document {
        uint256 id;
        uint256 goodsId;
        string cid;
        string docType;
        string fileName;
        string mimeType;
        uint256 fileSize;
        address uploadedBy;
        uint256 timestamp;
    }

    Counters.Counter private _goodsIdCounter;
    Counters.Counter private _transferIdCounter;
    Counters.Counter private _financeIdCounter;
    Counters.Counter private _documentIdCounter;

    uint256 public constant MAX_BATCH_SIZE = 10;
    uint256 public constant DEFAULT_PAGE_SIZE = 20;
    uint256 public constant MAX_DOCUMENTS_PER_TX = 5;

    mapping(address => Participant) public participants;
    mapping(uint256 => Goods) public goods;
    mapping(uint256 => FinanceApplication) public financeApplications;

    mapping(uint256 => uint256) public transferCount;
    mapping(uint256 => mapping(uint256 => TransferRecord)) public transferRecords;

    mapping(address => uint256) public userGoodsCount;
    mapping(address => mapping(uint256 => uint256)) public userGoodsIds;

    mapping(address => uint256) public userFinanceCount;
    mapping(address => mapping(uint256 => uint256)) public userFinanceIds;

    mapping(uint256 => uint256) public goodsDocumentCount;
    mapping(uint256 => mapping(uint256 => Document)) public goodsDocuments;

    event ParticipantRegistered(address indexed account, string name, string role);
    event ParticipantVerified(address indexed account);
    event GoodsCreated(uint256 indexed goodsId, string name, address indexed owner);
    event GoodsTransferred(uint256 indexed goodsId, address indexed from, address indexed to, uint256 timestamp);
    event GoodsBatchTransferred(uint256 batchSize, uint256 indexed from, address indexed to);
    event FinanceApplied(uint256 indexed applicationId, uint256 indexed goodsId, address indexed applicant, uint256 amount);
    event FinanceApproved(uint256 indexed applicationId, address indexed lender);
    event FinanceRejected(uint256 indexed applicationId);
    event FinanceRepaid(uint256 indexed applicationId);
    event DocumentAdded(uint256 indexed documentId, uint256 indexed goodsId, string cid, string docType, address indexed uploadedBy);
    event DocumentsBatchAdded(uint256 goodsId, uint256 count);

    error Unauthorized();
    error InvalidGoodsId();
    error InvalidStatus();
    error InsufficientPermission();
    error ParticipantNotVerified();
    error BatchSizeExceeded();
    error InvalidBatchItem();
    error InvalidPaginationParams();
    error TooManyDocuments();
    error EmptyCID();

    modifier onlyVerified() {
        if (!participants[msg.sender].isVerified) revert ParticipantNotVerified();
        _;
    }

    modifier onlyGoodsOwner(uint256 goodsId) {
        if (goods[goodsId].currentOwner != msg.sender) revert Unauthorized();
        _;
    }

    constructor() Ownable(msg.sender) {}

    function registerParticipant(string calldata name, string calldata role) external {
        require(bytes(name).length > 0, "Name is required");
        require(bytes(role).length > 0, "Role is required");
        
        participants[msg.sender] = Participant({
            account: msg.sender,
            name: name,
            role: role,
            isVerified: false,
            createdAt: block.timestamp
        });

        emit ParticipantRegistered(msg.sender, name, role);
    }

    function verifyParticipant(address account) external onlyOwner {
        participants[account].isVerified = true;
        emit ParticipantVerified(account);
    }

    function createGoods(
        string calldata name,
        string calldata description,
        string calldata batchNumber,
        uint256 quantity,
        string calldata unit,
        uint256 value,
        string calldata ipfsHash
    ) external onlyVerified returns (uint256) {
        _goodsIdCounter.increment();
        uint256 goodsId = _goodsIdCounter.current();

        goods[goodsId] = Goods({
            id: goodsId,
            name: name,
            description: description,
            batchNumber: batchNumber,
            quantity: quantity,
            unit: unit,
            value: value,
            currentOwner: msg.sender,
            status: GoodsStatus.Created,
            ipfsHash: ipfsHash,
            createdAt: block.timestamp,
            updatedAt: block.timestamp
        });

        uint256 userCount = userGoodsCount[msg.sender];
        userGoodsIds[msg.sender][userCount] = goodsId;
        userGoodsCount[msg.sender] = userCount + 1;

        emit GoodsCreated(goodsId, name, msg.sender);
        return goodsId;
    }

    function transferGoods(
        uint256 goodsId,
        address to,
        string calldata location,
        string calldata remark
    ) public onlyVerified onlyGoodsOwner(goodsId) {
        if (goods[goodsId].status == GoodsStatus.Financed) revert InvalidStatus();

        _transferIdCounter.increment();
        uint256 transferId = _transferIdCounter.current();

        uint256 count = transferCount[goodsId];
        transferRecords[goodsId][count] = TransferRecord({
            id: transferId,
            goodsId: goodsId,
            from: msg.sender,
            to: to,
            timestamp: block.timestamp,
            location: location,
            remark: remark
        });
        transferCount[goodsId] = count + 1;

        goods[goodsId].currentOwner = to;
        goods[goodsId].status = GoodsStatus.InTransit;
        goods[goodsId].updatedAt = block.timestamp;

        uint256 userCount = userGoodsCount[to];
        userGoodsIds[to][userCount] = goodsId;
        userGoodsCount[to] = userCount + 1;

        emit GoodsTransferred(goodsId, msg.sender, to, block.timestamp);
    }

    function batchTransferGoods(TransferBatchItem[] calldata items) external onlyVerified {
        uint256 batchSize = items.length;
        if (batchSize == 0) revert InvalidBatchItem();
        if (batchSize > MAX_BATCH_SIZE) revert BatchSizeExceeded();

        address to = items[0].to;

        for (uint256 i = 0; i < batchSize; ) {
            TransferBatchItem calldata item = items[i];
            
            if (item.to != to) revert InvalidBatchItem();
            if (goods[item.goodsId].currentOwner != msg.sender) revert Unauthorized();
            if (goods[item.goodsId].status == GoodsStatus.Financed) revert InvalidStatus();

            _transferIdCounter.increment();
            uint256 transferId = _transferIdCounter.current();

            uint256 count = transferCount[item.goodsId];
            transferRecords[item.goodsId][count] = TransferRecord({
                id: transferId,
                goodsId: item.goodsId,
                from: msg.sender,
                to: item.to,
                timestamp: block.timestamp,
                location: item.location,
                remark: item.remark
            });
            transferCount[item.goodsId] = count + 1;

            goods[item.goodsId].currentOwner = item.to;
            goods[item.goodsId].status = GoodsStatus.InTransit;
            goods[item.goodsId].updatedAt = block.timestamp;

            uint256 userCount = userGoodsCount[item.to];
            userGoodsIds[item.to][userCount] = item.goodsId;
            userGoodsCount[item.to] = userCount + 1;

            emit GoodsTransferred(item.goodsId, msg.sender, item.to, block.timestamp);

            unchecked {
                i++;
            }
        }

        emit GoodsBatchTransferred(batchSize, uint256(uint160(msg.sender)), to);
    }

    function confirmDelivery(uint256 goodsId) external onlyVerified onlyGoodsOwner(goodsId) {
        goods[goodsId].status = GoodsStatus.Delivered;
        goods[goodsId].updatedAt = block.timestamp;
    }

    function applyFinance(
        uint256 goodsId,
        uint256 amount,
        uint256 interestRate,
        uint256 termDays
    ) external onlyVerified onlyGoodsOwner(goodsId) {
        if (goods[goodsId].status == GoodsStatus.Financed) revert InvalidStatus();
        require(amount > 0, "Amount must be greater than 0");

        _financeIdCounter.increment();
        uint256 applicationId = _financeIdCounter.current();

        financeApplications[applicationId] = FinanceApplication({
            id: applicationId,
            goodsId: goodsId,
            applicant: msg.sender,
            amount: amount,
            interestRate: interestRate,
            termDays: termDays,
            status: FinanceStatus.Pending,
            lender: address(0),
            createdAt: block.timestamp,
            approvedAt: 0,
            repaidAt: 0
        });

        uint256 userCount = userFinanceCount[msg.sender];
        userFinanceIds[msg.sender][userCount] = applicationId;
        userFinanceCount[msg.sender] = userCount + 1;

        emit FinanceApplied(applicationId, goodsId, msg.sender, amount);
    }

    function approveFinance(uint256 applicationId) external onlyVerified payable {
        FinanceApplication storage app = financeApplications[applicationId];
        if (app.status != FinanceStatus.Pending) revert InvalidStatus();
        require(msg.value == app.amount, "Incorrect amount");

        app.status = FinanceStatus.Approved;
        app.lender = msg.sender;
        app.approvedAt = block.timestamp;

        goods[app.goodsId].status = GoodsStatus.Financed;

        (bool success, ) = payable(app.applicant).call{value: app.amount}("");
        require(success, "Transfer failed");

        emit FinanceApproved(applicationId, msg.sender);
    }

    function rejectFinance(uint256 applicationId) external onlyOwner {
        FinanceApplication storage app = financeApplications[applicationId];
        if (app.status != FinanceStatus.Pending) revert InvalidStatus();

        app.status = FinanceStatus.Rejected;
        emit FinanceRejected(applicationId);
    }

    function repayFinance(uint256 applicationId) external payable onlyVerified {
        FinanceApplication storage app = financeApplications[applicationId];
        if (app.status != FinanceStatus.Approved) revert InvalidStatus();
        require(app.applicant == msg.sender, "Only applicant can repay");

        uint256 interest = (app.amount * app.interestRate * app.termDays) / (365 * 10000);
        uint256 totalRepayment = app.amount + interest;
        require(msg.value >= totalRepayment, "Insufficient repayment amount");

        app.status = FinanceStatus.Repaid;
        app.repaidAt = block.timestamp;

        goods[app.goodsId].status = GoodsStatus.Delivered;

        (bool success, ) = payable(app.lender).call{value: totalRepayment}("");
        require(success, "Repayment transfer failed");

        emit FinanceRepaid(applicationId);
    }

    function getTransferHistory(uint256 goodsId, uint256 offset, uint256 limit) 
        external 
        view 
        returns (TransferRecord[] memory, uint256) 
    {
        if (limit == 0) revert InvalidPaginationParams();

        uint256 total = transferCount[goodsId];
        if (offset >= total) {
            return (new TransferRecord[](0), total);
        }

        uint256 actualLimit = limit;
        if (offset + limit > total) {
            actualLimit = total - offset;
        }

        TransferRecord[] memory records = new TransferRecord[](actualLimit);
        for (uint256 i = 0; i < actualLimit; ) {
            records[i] = transferRecords[goodsId][offset + i];
            unchecked {
                i++;
            }
        }

        return (records, total);
    }

    function getUserGoods(address user, uint256 offset, uint256 limit) 
        external 
        view 
        returns (uint256[] memory, uint256) 
    {
        if (limit == 0) revert InvalidPaginationParams();

        uint256 total = userGoodsCount[user];
        if (offset >= total) {
            return (new uint256[](0), total);
        }

        uint256 actualLimit = limit;
        if (offset + limit > total) {
            actualLimit = total - offset;
        }

        uint256[] memory ids = new uint256[](actualLimit);
        for (uint256 i = 0; i < actualLimit; ) {
            ids[i] = userGoodsIds[user][offset + i];
            unchecked {
                i++;
            }
        }

        return (ids, total);
    }

    function getUserFinanceApplications(address user, uint256 offset, uint256 limit) 
        external 
        view 
        returns (uint256[] memory, uint256) 
    {
        if (limit == 0) revert InvalidPaginationParams();

        uint256 total = userFinanceCount[user];
        if (offset >= total) {
            return (new uint256[](0), total);
        }

        uint256 actualLimit = limit;
        if (offset + limit > total) {
            actualLimit = total - offset;
        }

        uint256[] memory ids = new uint256[](actualLimit);
        for (uint256 i = 0; i < actualLimit; ) {
            ids[i] = userFinanceIds[user][offset + i];
            unchecked {
                i++;
            }
        }

        return (ids, total);
    }

    function getAllTransferRecords(uint256 goodsId) external view returns (TransferRecord[] memory) {
        uint256 total = transferCount[goodsId];
        TransferRecord[] memory records = new TransferRecord[](total);
        
        for (uint256 i = 0; i < total; ) {
            records[i] = transferRecords[goodsId][i];
            unchecked {
                i++;
            }
        }
        
        return records;
    }

    function getGoodsCount() external view returns (uint256) {
        return _goodsIdCounter.current();
    }

    function getFinanceCount() external view returns (uint256) {
        return _financeIdCounter.current();
    }

    function addDocument(
        uint256 goodsId,
        string calldata cid,
        string calldata docType,
        string calldata fileName,
        string calldata mimeType,
        uint256 fileSize
    ) external onlyVerified onlyGoodsOwner(goodsId) returns (uint256) {
        if (bytes(cid).length == 0) revert EmptyCID();

        _documentIdCounter.increment();
        uint256 documentId = _documentIdCounter.current();

        uint256 count = goodsDocumentCount[goodsId];
        goodsDocuments[goodsId][count] = Document({
            id: documentId,
            goodsId: goodsId,
            cid: cid,
            docType: docType,
            fileName: fileName,
            mimeType: mimeType,
            fileSize: fileSize,
            uploadedBy: msg.sender,
            timestamp: block.timestamp
        });
        goodsDocumentCount[goodsId] = count + 1;

        emit DocumentAdded(documentId, goodsId, cid, docType, msg.sender);
        return documentId;
    }

    function addDocumentsBatch(
        uint256 goodsId,
        string[] calldata cids,
        string[] calldata docTypes,
        string[] calldata fileNames,
        string[] calldata mimeTypes,
        uint256[] calldata fileSizes
    ) external onlyVerified onlyGoodsOwner(goodsId) {
        uint256 count = cids.length;
        if (count == 0) revert TooManyDocuments();
        if (count > MAX_DOCUMENTS_PER_TX) revert TooManyDocuments();
        require(count == docTypes.length && count == fileNames.length && count == mimeTypes.length && count == fileSizes.length, "Array length mismatch");

        for (uint256 i = 0; i < count; ) {
            if (bytes(cids[i]).length == 0) revert EmptyCID();

            _documentIdCounter.increment();
            uint256 documentId = _documentIdCounter.current();

            uint256 docCount = goodsDocumentCount[goodsId];
            goodsDocuments[goodsId][docCount] = Document({
                id: documentId,
                goodsId: goodsId,
                cid: cids[i],
                docType: docTypes[i],
                fileName: fileNames[i],
                mimeType: mimeTypes[i],
                fileSize: fileSizes[i],
                uploadedBy: msg.sender,
                timestamp: block.timestamp
            });
            goodsDocumentCount[goodsId] = docCount + 1;

            emit DocumentAdded(documentId, goodsId, cids[i], docTypes[i], msg.sender);

            unchecked {
                i++;
            }
        }

        emit DocumentsBatchAdded(goodsId, count);
    }

    function getGoodsDocuments(uint256 goodsId, uint256 offset, uint256 limit)
        external
        view
        returns (Document[] memory, uint256)
    {
        if (limit == 0) revert InvalidPaginationParams();

        uint256 total = goodsDocumentCount[goodsId];
        if (offset >= total) {
            return (new Document[](0), total);
        }

        uint256 actualLimit = limit;
        if (offset + limit > total) {
            actualLimit = total - offset;
        }

        Document[] memory docs = new Document[](actualLimit);
        for (uint256 i = 0; i < actualLimit; ) {
            docs[i] = goodsDocuments[goodsId][offset + i];
            unchecked {
                i++;
            }
        }

        return (docs, total);
    }

    function getDocumentCount() external view returns (uint256) {
        return _documentIdCounter.current();
    }
}
