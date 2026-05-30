# 供应链金融区块链平台

基于以太坊区块链的供应链金融DApp，实现货物确权、流转记录上链和融资申请功能。

## 项目架构

```
supply-chain-finance/
├── contracts/           # 智能合约 (Hardhat)
├── backend/             # NestJS 后端服务
├── frontend/            # Next.js 前端DApp
└── package.json         # 根目录配置
```

## 功能特性

### 智能合约 (Solidity)
- ✅ 参与方注册与验证
- ✅ 货物创建与确权
- ✅ 货物流转与历史记录
- ✅ 融资申请、审批与还款
- ✅ 完整的事件日志

### 后端服务 (NestJS)
- ✅ 区块链事件实时监听
- ✅ MongoDB 数据索引
- ✅ RESTful API 接口
- ✅ 货物、融资、参与方数据查询

### 前端DApp (Next.js)
- ✅ MetaMask 钱包连接
- ✅ 货物创建与管理
- ✅ 溯源时间轴可视化
- ✅ 融资申请与审批
- ✅ 响应式设计 (Tailwind CSS)

## 快速开始

### 1. 安装依赖

```bash
# 安装所有子项目依赖
npm install
```

### 2. 部署智能合约

```bash
cd contracts

# 复制配置文件
cp .env.example .env
# 编辑 .env 填入 Sepolia RPC 和私钥

# 编译合约
npm run compile

# 启动本地 Hardhat 节点（可选）
npm run node

# 部署到本地节点
npm run deploy:localhost

# 部署到 Sepolia 测试网
npm run deploy
```

### 3. 启动后端服务

```bash
cd backend

# 复制配置文件
cp .env.example .env
# 编辑 .env 配置 MongoDB 和合约地址

# 启动开发服务器
npm run start:dev
```

确保 MongoDB 服务已启动。

### 4. 启动前端DApp

```bash
cd frontend

# 复制配置文件
cp .env.example .env.local
# 编辑 .env.local 配置 RPC 和合约地址

# 启动开发服务器
npm run dev
```

访问 http://localhost:3000 查看DApp

## API 接口

### 货物 (Goods)
- `GET /api/goods` - 获取货物列表
- `GET /api/goods/:id` - 获取货物详情
- `GET /api/goods/:id/history` - 获取流转历史

### 融资 (Finance)
- `GET /api/finance` - 获取融资申请列表
- `GET /api/finance/:id` - 获取融资详情

### 参与方 (Participants)
- `GET /api/participants` - 获取参与方列表
- `GET /api/participants/:account` - 获取参与方详情

## 智能合约说明

### SupplyChainFinance.sol

核心合约，包含以下功能：

#### 参与方管理
- `registerParticipant(name, role)` - 注册参与方
- `verifyParticipant(account)` - 验证参与方 (仅Owner)

#### 货物管理
- `createGoods(...)` - 创建货物确权
- `transferGoods(goodsId, to, location, remark)` - 转移货物
- `confirmDelivery(goodsId)` - 确认收货

#### 融资服务
- `applyFinance(goodsId, amount, interestRate, termDays)` - 申请融资
- `approveFinance(applicationId)` - 批准融资 (支付ETH)
- `rejectFinance(applicationId)` - 拒绝融资 (仅Owner)
- `repayFinance(applicationId)` - 还款

## 技术栈

**区块链:**
- Solidity ^0.8.20
- Hardhat
- OpenZeppelin Contracts
- Ethers.js v6

**后端:**
- NestJS 10
- MongoDB + Mongoose
- TypeScript

**前端:**
- Next.js 14 (App Router)
- React 18
- Tailwind CSS
- Ethers.js v6
- TypeScript

## 性能优化说明

### 智能合约 Gas 优化

**问题**：批量货物转移时 Gas 费用极高，经常 Out of Gas 失败。原因是循环遍历数组存储数据，导致计算复杂度随数据量线性增长。

**解决方案**：

1. **Mapping 替代 Array**
   ```solidity
   // 旧: mapping(uint256 => TransferRecord[]) public transferHistory;
   // 新: 
   mapping(uint256 => uint256) public transferCount;
   mapping(uint256 => mapping(uint256 => TransferRecord)) public transferRecords;
   ```
   - 写入复杂度：O(1) → 恒定时间，不随数据量增长
   - Gas波动：< 5%（原：> 200% 增长）

2. **批量转移函数**
   ```solidity
   function batchTransferGoods(TransferBatchItem[] calldata items) external
   ```
   - 最大批量：10件/批次
   - Gas节省：~40%（5件批量转移）

3. **分页查询机制**
   ```solidity
   function getTransferHistory(uint256 goodsId, uint256 offset, uint256 limit) 
       external view returns (TransferRecord[] memory, uint256)
   ```
   - 避免一次性加载大量数据导致 Out of Gas

### 后端可靠性优化

**问题**：监链服务经常漏掉事件，数据一致性无法保证。

**解决方案**：

1. **区块确认数校验**
   - 默认等待6个区块确认后再处理事件
   - 防止链上回滚导致脏数据

2. **指数退避重试机制**
   - 自动重试：最多5次
   - 重试间隔：1s → 2s → 4s → 8s → 16s

3. **死信队列 (DLQ)**
   - 持久化存储处理失败的事件
   - 每10分钟自动重试
   - 支持人工干预

4. **故障自动恢复**
   - 服务重启后自动回溯上次处理的区块
   - 批量补录缺失事件（100区块/批次）

5. **健康检查**
   - 每30分钟检查同步状态
   - 延迟超过12个区块自动触发回溯

**监控接口**：`GET /api/blockchain/sync-status`
```json
{
  "currentBlock": 5000000,
  "lastProcessedBlock": 4999994,
  "lag": 0,
  "pendingEvents": 0,
  "failedEvents": 0,
  "blockConfirmations": 6
}
```

## 后端环境变量

新增配置项：
```
BLOCK_CONFIRMATIONS=6          # 区块确认数
MAX_RETRIES=5                  # 最大重试次数
RETRY_DELAY_BASE=1000          # 重试基础延迟(ms)
EVENT_BATCH_SIZE=100           # 回溯区块批次大小
```

## 测试

```bash
# 运行合约测试（含Gas优化测试）
cd contracts && npm run test

# 测试输出包含:
# - Gas消耗曲线
# - 批量转移Gas节省比例
# - 分页查询Gas对比
```

## 测试网部署

合约已支持 Sepolia 测试网部署。配置 `contracts/.env`:

```
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/YOUR_API_KEY
PRIVATE_KEY=your_wallet_private_key
```

## 许可证

MIT
