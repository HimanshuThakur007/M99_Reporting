# External MSSQL Database Connectivity Module

A fast, resilient, and enterprise-grade MS SQL Server connectivity module designed for high-throughput data extraction from remote SQL Server instances.

## 🚀 Key Architectural Features

- **Singleton Connection Pooling:** Dedicated connection pool per target database (`cpdb`, `LOGICDBS99`). Connections stay open and are reused across requests, avoiding expensive TCP & TLS handshakes.
- **Concurrent Request Deduplication:** Prevents "thundering herd" connection storms by caching in-flight connection promises.
- **Auto-Recovery & Error Handling:** Attaches pool error listeners to safely catch connection resets/socket disconnects and transparently re-establish healthy pools.
- **SQL Injection Prevention:** Fully parameterized queries with automatic JavaScript-to-MSSQL type mapping (`NVarChar`, `Int`, `BigInt`, `Float`, `Bit`, `DateTime2`, `VarBinary`).
- **Memory-Efficient Streaming:** `streamQuery` allows streaming millions of records with backpressure handling without memory exhaustion.
- **Atomic Transactions:** Helper for multi-step transactional operations with automatic rollback on failure.
- **Multi-Database Support:** Pre-configured clients for `cpdb` and `LOGICDBS99`, plus dynamic database switching on the same host.

---

## ⚙️ Configuration (.env)

```env
MSSQL_HOST=20.235.75.118
MSSQL_PORT=1433
MSSQL_USERNAME=sa
MSSQL_PASSWORD=Market@99
MSSQL_DATABASE=cpdb
MSSQL_DATABASE2=LOGICDBS99
MSSQL_ENCRYPT=no
MSSQL_TRUST_CERT=true
MSSQL_POOL_MIN=2
MSSQL_POOL_MAX=10
MSSQL_TIMEOUT=30000
```

---

## 📖 Usage Examples

### 1. Querying `cpdb`

```typescript
import { cpdb } from "../database/external";

interface Branch {
  branch_code: number;
  branch_name: string;
}

// Parameterized query (Fast and Secure)
const branches = await cpdb.query<Branch>(
  "SELECT branch_code, branch_name FROM branch_master WHERE state = @state",
  { state: "DELHI" }
);

console.log(branches.rows);
```

### 2. Querying `LOGICDBS99`

```typescript
import { logicDb } from "../database/external";

// Fetch single record
const stockItem = await logicDb.queryOne(
  "SELECT TOP 1 * FROM item_master WHERE item_code = @itemCode",
  { itemCode: "1001" }
);
```

### 3. Memory-Efficient Streaming (Large Datasets)

```typescript
import { cpdb } from "../database/external";

// Streams rows one-by-one without buffering everything in memory
await cpdb.stream(
  "SELECT * FROM large_sales_table WHERE txn_date >= @fromDate",
  async (row) => {
    // Process each row (e.g. sync or transform)
    await processRow(row);
  },
  { fromDate: new Date("2026-01-01") }
);
```

### 4. Transactions

```typescript
import { cpdb } from "../database/external";

await cpdb.transaction(async (txRequest) => {
  await txRequest.query("UPDATE sync_status SET in_progress = 1");
  await txRequest.query("INSERT INTO audit_log (action) VALUES ('SYNC_STARTED')");
});
```

### 5. Health Check / Ping

```typescript
import { cpdb, logicDb } from "../database/external";

const health = await cpdb.ping();
console.log(health);
// { status: 'healthy', database: 'cpdb', latencyMs: 12, serverVersion: 'Microsoft SQL Server...' }
```

---

## 🧪 Testing Connectivity

Run the built-in diagnostic test:

```bash
npm run test:mssql
```
