import { useState, useEffect, useMemo } from "react";
import {
  Server,
  Database,
  RefreshCw,
  XCircle,
  AlertCircle,
  Search,
  Table as TableIcon,
  Columns,
  Eye,
  Activity,
  Layers,
  ShieldCheck,
  Clock,
  ChevronRight,
  Wifi,
  CheckCircle2,
  Terminal,
  Copy,
  Check,
  Code2,
} from "lucide-react";
import { serverStatusApi } from "../services/serverStatusApi";
import { useTheme } from "../../../context/ThemeContext";
import type {
  ServerStatusResponse,
  TableItem,
  TableDetailsResponse,
} from "../services/serverStatusApi";

export default function ServerConnectivityView() {
  const { activeAccent } = useTheme();
  const [loadingStatus, setLoadingStatus] = useState<boolean>(true);
  const [statusData, setStatusData] = useState<ServerStatusResponse | null>(null);
  const [selectedDb, setSelectedDb] = useState<string>("cpdb");

  // Tables state
  const [loadingTables, setLoadingTables] = useState<boolean>(false);
  const [tables, setTables] = useState<TableItem[]>([]);
  const [tableSearch, setTableSearch] = useState<string>("");
  const [selectedTable, setSelectedTable] = useState<TableItem | null>(null);

  // Table details state
  const [loadingDetails, setLoadingDetails] = useState<boolean>(false);
  const [tableDetails, setTableDetails] = useState<TableDetailsResponse | null>(null);
  const [activeDetailTab, setActiveDetailTab] = useState<"preview" | "columns" | "query">("preview");
  const [copiedQuery, setCopiedQuery] = useState(false);

  // Quick test connection state - Pre-filled with remote Azure server
  const [testHost, setTestHost] = useState<string>("20.235.75.118");
  const [testPort, setTestPort] = useState<string>("1433");
  const [testDb, setTestDb] = useState<string>("cpdb");
  const [testingConnection, setTestingConnection] = useState<boolean>(false);
  const [testResult, setTestResult] = useState<{
    status: "connected" | "disconnected";
    message: string;
    latencyMs?: number;
    serverVersion?: string;
    troubleshooting?: string;
  } | null>(null);

  const handleTestConnection = async () => {
    setTestingConnection(true);
    setTestResult(null);
    try {
      const res = await serverStatusApi.testConnection({
        host: testHost,
        port: Number(testPort),
        database: testDb,
      });
      if (res.status === "connected") {
        setTestResult({
          status: "connected",
          message: res.message || `Connected successfully to ${testHost}:${testPort}`,
          latencyMs: res.latencyMs,
          serverVersion: res.serverVersion,
        });
      } else {
        setTestResult({
          status: "disconnected",
          message: res.error || "Connection attempt timed out",
          troubleshooting: res.troubleshooting,
        });
      }
    } catch (err: any) {
      setTestResult({
        status: "disconnected",
        message: err?.message || "Connection failed",
      });
    } finally {
      setTestingConnection(false);
    }
  };

  // Load status on mount
  const fetchStatus = async () => {
    setLoadingStatus(true);
    try {
      const data = await serverStatusApi.getServerStatus();
      setStatusData(data);
      if (data?.databases && !data.databases[selectedDb]) {
        const firstDb = Object.keys(data.databases)[0];
        if (firstDb) setSelectedDb(firstDb);
      }
    } catch (err: any) {
      console.error("Failed to fetch server status:", err);
    } finally {
      setLoadingStatus(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  // Fetch tables when selectedDb changes
  const fetchTables = async (dbName: string) => {
    setLoadingTables(true);
    setSelectedTable(null);
    setTableDetails(null);
    try {
      const res = await serverStatusApi.getDatabaseTables(dbName);
      if (res.success) {
        setTables(res.tables || []);
        if (res.tables && res.tables.length > 0) {
          setSelectedTable(res.tables[0]);
        }
      } else {
        setTables([]);
      }
    } catch (err) {
      console.error(`Failed to fetch tables for ${dbName}:`, err);
      setTables([]);
    } finally {
      setLoadingTables(false);
    }
  };

  useEffect(() => {
    if (selectedDb) {
      fetchTables(selectedDb);
    }
  }, [selectedDb]);

  // Fetch table details when selectedTable changes
  useEffect(() => {
    if (!selectedTable || !selectedDb) return;

    let isMounted = true;
    setLoadingDetails(true);
    serverStatusApi
      .getTableDetails(selectedDb, selectedTable.name, selectedTable.schema)
      .then((res) => {
        if (isMounted) {
          setTableDetails(res);
        }
      })
      .catch((err) => {
        console.error("Failed to load table details:", err);
        if (isMounted) setTableDetails(null);
      })
      .finally(() => {
        if (isMounted) setLoadingDetails(false);
      });

    return () => {
      isMounted = false;
    };
  }, [selectedTable, selectedDb]);

  // Filtered tables
  const filteredTables = useMemo(() => {
    if (!tableSearch.trim()) return tables;
    const query = tableSearch.toLowerCase();
    return tables.filter(
      (t) =>
        t.name.toLowerCase().includes(query) ||
        t.schema.toLowerCase().includes(query)
    );
  }, [tables, tableSearch]);

  const activeDbInfo = statusData?.databases?.[selectedDb];
  const isServerConnected =
    statusData?.server?.overallStatus === "connected" ||
    statusData?.server?.overallStatus === "partially_connected";

  const generatedQuery = selectedTable
    ? `SELECT TOP 50 *\nFROM [${selectedTable.schema}].[${selectedTable.name}]\nORDER BY 1 DESC;`
    : "";

  const handleCopyQuery = () => {
    navigator.clipboard.writeText(generatedQuery);
    setCopiedQuery(true);
    setTimeout(() => setCopiedQuery(false), 2000);
  };

  return (
    <div className="space-y-2.5">
      {/* 1. Server Connection Summary Header Card */}
      <div className="p-3.5 rounded-[4px] bg-white dark:bg-[#0b1120] border border-slate-300 dark:border-slate-800 space-y-3">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5">
            <div
              className={`p-3.5 rounded-[4px] flex items-center justify-center ${
                isServerConnected
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shadow-xs"
                  : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shadow-xs"
              }`}
            >
              <Server size={26} />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
                  External MS SQL Server
                </h2>
                {loadingStatus ? (
                  <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-500 border border-slate-200 dark:border-slate-700">
                    <RefreshCw size={11} className="animate-spin" />
                    Checking Connection...
                  </span>
                ) : isServerConnected ? (
                  <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30">
                    <span className="relative flex h-2 w-2">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
                    </span>
                    Connected & Healthy
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30">
                    <XCircle size={12} />
                    Unreachable (Firewall/Timeout)
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Target Node:{" "}
                <code className="font-mono font-bold text-slate-800 dark:text-slate-200 bg-slate-100 dark:bg-slate-800/80 px-1.5 py-0.5 rounded-md">
                  {statusData?.server?.host || "20.235.75.118"}:{statusData?.server?.port || 1433}
                </code>
                {" • "}
                User:{" "}
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {statusData?.server?.user || "sa"}
                </span>
                {statusData?.server?.lastChecked && (
                  <span className="hidden sm:inline">
                    {" • "}
                    Last ping: {new Date(statusData.server.lastChecked).toLocaleTimeString()}
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex items-center gap-2 self-start md:self-auto">
            <button
              onClick={() => {
                fetchStatus();
                if (selectedDb) fetchTables(selectedDb);
              }}
              disabled={loadingStatus || isServerConnected}
              title={
                isServerConnected
                  ? "SQL Server is connected and active. No need to refresh."
                  : "Ping external server to verify connection"
              }
              style={!isServerConnected ? { backgroundColor: activeAccent.primary } : undefined}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-[4px] text-xs font-bold transition-all ${
                isServerConnected
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/30 cursor-not-allowed shadow-none"
                  : "text-white shadow-md hover:opacity-90 active:scale-98 cursor-pointer disabled:opacity-50"
              }`}
            >
              {isServerConnected ? (
                <>
                  <CheckCircle2 size={13} className="text-emerald-500" />
                  <span>Connected & Active</span>
                </>
              ) : (
                <>
                  <RefreshCw size={13} className={loadingStatus ? "animate-spin" : ""} />
                  <span>Ping & Re-check</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Server Quick Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="p-3.5 rounded-[4px] bg-slate-50/70 dark:bg-slate-850/50 border border-slate-200/60 dark:border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
              Encryption
            </span>
            <div className="flex items-center gap-1.5 mt-1 font-semibold text-xs text-slate-800 dark:text-slate-200">
              <ShieldCheck size={14} className="text-emerald-500" />
              <span>{statusData?.server?.encrypt ? "Enabled" : "Disabled (Standard)"}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-[4px] bg-slate-50/70 dark:bg-slate-850/50 border border-slate-200/60 dark:border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
              Trust Server Cert
            </span>
            <div className="flex items-center gap-1.5 mt-1 font-semibold text-xs text-slate-800 dark:text-slate-200">
              <ShieldCheck size={14} className="text-blue-500" />
              <span>{statusData?.server?.trustServerCertificate ? "Yes (Active)" : "No"}</span>
            </div>
          </div>

          <div className="p-3.5 rounded-[4px] bg-slate-50/70 dark:bg-slate-850/50 border border-slate-200/60 dark:border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
              {selectedDb} Latency
            </span>
            <div className="flex items-center gap-1.5 mt-1 font-semibold text-xs text-slate-800 dark:text-slate-200">
              <Clock size={14} className="text-amber-500" />
              <span>
                {activeDbInfo?.health?.latencyMs !== undefined
                  ? `${activeDbInfo.health.latencyMs} ms`
                  : "N/A (Timeout)"}
              </span>
            </div>
          </div>

          <div className="p-3.5 rounded-[4px] bg-slate-50/70 dark:bg-slate-850/50 border border-slate-200/60 dark:border-slate-800">
            <span className="text-[10px] uppercase font-bold text-slate-400 block tracking-wider">
              Connection Pool
            </span>
            <div className="flex items-center gap-1.5 mt-1 font-semibold text-xs text-slate-800 dark:text-slate-200">
              <Activity size={14} className="text-indigo-500" />
              <span>
                {activeDbInfo?.pool
                  ? `${activeDbInfo.pool.size} conn (${activeDbInfo.pool.available} idle)`
                  : "Standby"}
              </span>
            </div>
          </div>
        </div>

        {/* Disconnection Warning & Diagnostics Panel */}
        {!isServerConnected && !loadingStatus && (
          <div className="space-y-4 pt-1">
            <div className="p-5 rounded-[4px] bg-amber-500/10 border border-amber-500/25 flex items-start gap-3.5 text-xs text-amber-900 dark:text-amber-200">
              <AlertCircle size={20} className="mt-0.5 shrink-0 text-amber-600 dark:text-amber-400" />
              <div className="space-y-3 flex-1">
                <div>
                  <p className="font-extrabold text-sm text-amber-950 dark:text-amber-100">
                    Port 1433 Connection Blocked to {statusData?.server?.host || "20.235.75.118"}:1433
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-900/90 dark:text-amber-300">
                    TCP connection to remote port 1433 is timing out. This typically means the Azure Network Security Group (NSG) or Windows Defender Firewall on the VM has not allowed inbound TCP traffic on port 1433.
                  </p>
                </div>

                {/* 2 Clear Guidance Steps */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div className="p-3.5 rounded-[4px] bg-white/80 dark:bg-slate-900/70 border border-amber-300/70 dark:border-amber-900/50 text-[11px] space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-amber-950 dark:text-amber-100">
                      <Wifi size={13} className="text-amber-600" />
                      <span>Action 1: Azure Portal NSG</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-normal">
                      In Azure Portal VM Networking, add an Inbound Security Rule for <strong>TCP Port 1433</strong> with Action <strong>Allow</strong>.
                    </p>
                  </div>

                  <div className="p-3.5 rounded-[4px] bg-white/80 dark:bg-slate-900/70 border border-amber-300/70 dark:border-amber-900/50 text-[11px] space-y-1">
                    <div className="flex items-center gap-1.5 font-bold text-amber-950 dark:text-amber-100">
                      <Terminal size={13} className="text-indigo-600" />
                      <span>Action 2: Windows Server Firewall</span>
                    </div>
                    <p className="text-slate-600 dark:text-slate-400 leading-normal">
                      Run in PowerShell on server: <code className="font-mono bg-slate-100 dark:bg-slate-800 px-1 py-0.5 rounded text-[10px]">New-NetFirewallRule -DisplayName "MSSQL 1433" -Direction Inbound -LocalPort 1433 -Protocol TCP -Action Allow</code>
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Connection Tester Form */}
            <div className="p-5 rounded-[4px] bg-slate-50 dark:bg-slate-850/60 border border-slate-200 dark:border-slate-800 space-y-3.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 flex items-center gap-1.5">
                  <Activity size={14} className="text-accent" />
                  <span>Interactive Connection Probe</span>
                </span>
                {/* One-click IP chips */}
                <div className="flex items-center gap-1.5 text-[10px]">
                  <span className="text-slate-400">Presets:</span>
                  <button
                    type="button"
                    onClick={() => {
                      setTestHost("20.235.75.118");
                      setTestPort("1433");
                      setTestDb("cpdb");
                    }}
                    className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-mono hover:bg-slate-100 cursor-pointer"
                  >
                    Remote Azure (20.235.75.118)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setTestHost("127.0.0.1");
                      setTestPort("1433");
                      setTestDb("reporting_db");
                    }}
                    className="px-2 py-0.5 rounded-md bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-mono hover:bg-slate-100 cursor-pointer"
                  >
                    Local Docker (127.0.0.1)
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Host / IP
                  </label>
                  <input
                    type="text"
                    value={testHost}
                    onChange={(e) => setTestHost(e.target.value)}
                    placeholder="20.235.75.118"
                    className="w-full px-3 py-2 rounded-[4px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-accent/30"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Port
                  </label>
                  <input
                    type="text"
                    value={testPort}
                    onChange={(e) => setTestPort(e.target.value)}
                    placeholder="1433"
                    className="w-full px-3 py-2 rounded-[4px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-accent/30"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1">
                    Database
                  </label>
                  <input
                    type="text"
                    value={testDb}
                    onChange={(e) => setTestDb(e.target.value)}
                    placeholder="cpdb"
                    className="w-full px-3 py-2 rounded-[4px] border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-mono text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-accent/30"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testingConnection}
                  style={{ backgroundColor: activeAccent.primary }}
                  className="px-4 py-2 rounded-[4px] text-white text-xs font-bold shadow-md hover:opacity-90 active:scale-98 transition-all cursor-pointer flex items-center gap-2 disabled:opacity-50"
                >
                  <RefreshCw size={13} className={testingConnection ? "animate-spin" : ""} />
                  <span>{testingConnection ? "Testing Route..." : "Run Probe Test"}</span>
                </button>

                {testResult && (
                  <div
                    className={`flex items-center gap-1.5 text-xs font-bold px-3 py-1.5 rounded-[4px] ${
                      testResult.status === "connected"
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
                        : "bg-rose-500/15 text-rose-700 dark:text-rose-400 border border-rose-500/30"
                    }`}
                  >
                    {testResult.status === "connected" ? (
                      <>
                        <CheckCircle2 size={14} />
                        <span>Connected ({testResult.latencyMs}ms)</span>
                      </>
                    ) : (
                      <>
                        <XCircle size={14} />
                        <span className="truncate max-w-[280px]" title={testResult.message}>
                          Failed ({testResult.message})
                        </span>
                      </>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* 2. Database Selection Bar */}
      <div className="flex items-center gap-3 border-b border-slate-200 dark:border-slate-800 pb-3">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider pl-1">
          Databases:
        </span>
        <div className="flex items-center gap-2 p-1.5 rounded-[4px] bg-slate-100/90 dark:bg-slate-900/90 border border-slate-300 dark:border-slate-800">
          {["cpdb", "LOGICDBS99"].map((dbName) => {
            const isSelected = selectedDb === dbName;
            const dbData = statusData?.databases?.[dbName];
            const isConnected = dbData?.isConnected || false;

            return (
              <button
                key={dbName}
                onClick={() => setSelectedDb(dbName)}
                style={isSelected ? { backgroundColor: activeAccent.primary } : undefined}
                className={`flex items-center gap-2 px-4 py-2 rounded-[4px] text-xs font-bold transition-all cursor-pointer ${
                  isSelected
                    ? "text-white shadow-md ring-1 ring-white/20 scale-[1.02]"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-white/80 dark:hover:bg-slate-800"
                }`}
              >
                <Database size={14} />
                <span>{dbName}</span>
                <span
                  className={`h-2 w-2 rounded-full ${
                    isConnected ? "bg-emerald-400 ring-2 ring-emerald-400/30" : "bg-rose-400"
                  }`}
                />
              </button>
            );
          })}
        </div>
      </div>

      {/* 3. Main Split View: Tables List (Left) & Table Inspector (Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 min-h-[540px]">
        {/* Left Column: Tables Directory (4 cols) */}
        <div className="lg:col-span-4 rounded-[4px] bg-white dark:bg-[#0b1120] border border-slate-300 dark:border-slate-800 p-3.5 flex flex-col space-y-2.5">
          <div className="flex items-center justify-between pb-1">
            <div className="flex items-center gap-2">
              <div className="p-1.5 rounded-[3px] bg-blue-500/10 text-blue-600 dark:text-blue-400">
                <TableIcon size={16} />
              </div>
              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Tables in {selectedDb}
              </h3>
            </div>
            <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 bg-slate-100 dark:bg-slate-800/80 px-2.5 py-0.5 rounded-[3px]">
              {tables.length} tables
            </span>
          </div>

          {/* Search Table */}
          <div className="relative">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
            />
            <input
              type="text"
              placeholder="Filter tables..."
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              className="w-full pl-8 pr-3 py-2 rounded-[4px] border border-slate-200 dark:border-slate-750 bg-slate-50 dark:bg-slate-850 text-xs text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-accent/30"
            />
          </div>

          {/* Table List Scrollable */}
          <div className="flex-1 overflow-y-auto space-y-1.5 pr-1 max-h-[520px] sidebar-scrollbar">
            {loadingTables ? (
              <div className="py-16 flex flex-col items-center justify-center text-slate-400 gap-2">
                <RefreshCw size={20} className="animate-spin text-accent" />
                <span className="text-xs font-semibold">Loading tables from {selectedDb}...</span>
              </div>
            ) : filteredTables.length === 0 ? (
              <div className="py-16 text-center text-slate-400">
                <TableIcon size={28} className="mx-auto mb-2 opacity-30" />
                <p className="text-xs font-semibold">No tables found</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {tableSearch ? "Try another search term" : "Tables will appear once port 1433 is connected"}
                </p>
              </div>
            ) : (
              filteredTables.map((table) => {
                const isSelected = selectedTable?.name === table.name;
                return (
                  <button
                    key={`${table.schema}.${table.name}`}
                    onClick={() => setSelectedTable(table)}
                    style={
                      isSelected
                        ? {
                            borderColor: activeAccent.primary,
                            backgroundColor: `${activeAccent.primary}12`,
                          }
                        : undefined
                    }
                    className={`w-full text-left p-3 rounded-[4px] border transition-all cursor-pointer flex items-center justify-between ${
                      isSelected
                        ? " font-semibold ring-1 ring-accent/30"
                        : "border-transparent hover:border-slate-200 dark:hover:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-850/60 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <div className="truncate pr-2">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono font-semibold px-1.5 py-0.2 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-500">
                          {table.schema}
                        </span>
                        <span
                          className="text-xs font-bold truncate"
                          style={isSelected ? { color: activeAccent.primary } : undefined}
                        >
                          {table.name}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 mt-1 text-[10px] text-slate-400 font-medium">
                        <span>{table.columnCount} columns</span>
                        <span>•</span>
                        <span>{table.approxRows ? Number(table.approxRows).toLocaleString() : 0} rows</span>
                      </div>
                    </div>
                    <ChevronRight
                      size={14}
                      style={isSelected ? { color: activeAccent.primary } : undefined}
                      className={!isSelected ? "text-slate-300 dark:text-slate-600" : ""}
                    />
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Table Inspector & Data Preview (8 cols) */}
        <div className="lg:col-span-8 rounded-[4px] bg-white dark:bg-[#0b1120] border border-slate-300 dark:border-slate-800 p-3.5 flex flex-col space-y-3">
          {selectedTable ? (
            <>
              {/* Table Header Bar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800">
                <div>
                  <div className="flex items-center gap-2">
                    <div className="p-1.5 rounded-[3px] bg-indigo-500/10 text-indigo-600 dark:text-indigo-400">
                      <Layers size={16} />
                    </div>
                    <h3 className="text-base font-extrabold text-slate-900 dark:text-white">
                      <span className="text-slate-400 font-normal">{selectedTable.schema}.</span>
                      {selectedTable.name}
                    </h3>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Database: <span className="font-bold text-slate-700 dark:text-slate-300">{selectedDb}</span>
                    {" • "}
                    Approx. Rows: <span className="font-bold text-slate-700 dark:text-slate-300">{Number(selectedTable.approxRows || 0).toLocaleString()}</span>
                    {" • "}
                    Columns: <span className="font-bold text-slate-700 dark:text-slate-300">{selectedTable.columnCount}</span>
                  </p>
                </div>

                {/* Sub-tab Switcher */}
                <div className="flex items-center gap-1 p-1 rounded-[4px] bg-slate-100/90 dark:bg-slate-850 border border-slate-200/80 dark:border-slate-800 shadow-3xs">
                  <button
                    onClick={() => setActiveDetailTab("preview")}
                    style={activeDetailTab === "preview" ? { backgroundColor: activeAccent.primary } : undefined}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-bold transition-all cursor-pointer ${
                      activeDetailTab === "preview"
                        ? "text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <Eye size={13} />
                    <span>Data Preview (Top 15)</span>
                  </button>
                  <button
                    onClick={() => setActiveDetailTab("columns")}
                    style={activeDetailTab === "columns" ? { backgroundColor: activeAccent.primary } : undefined}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-bold transition-all cursor-pointer ${
                      activeDetailTab === "columns"
                        ? "text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <Columns size={13} />
                    <span>Schema ({tableDetails?.columns.length || selectedTable.columnCount})</span>
                  </button>
                  <button
                    onClick={() => setActiveDetailTab("query")}
                    style={activeDetailTab === "query" ? { backgroundColor: activeAccent.primary } : undefined}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-[3px] text-xs font-bold transition-all cursor-pointer ${
                      activeDetailTab === "query"
                        ? "text-white shadow-xs"
                        : "text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                    }`}
                  >
                    <Code2 size={13} />
                    <span>SQL Query</span>
                  </button>
                </div>
              </div>

              {/* Tab Content */}
              {loadingDetails ? (
                <div className="py-24 flex flex-col items-center justify-center text-slate-400 gap-2">
                  <RefreshCw size={22} className="animate-spin text-accent" />
                  <span className="text-xs font-semibold">Reading table metadata and records...</span>
                </div>
              ) : activeDetailTab === "preview" ? (
                /* Sub-tab 1: Sample Rows Preview */
                <div className="flex-1 flex flex-col min-h-0">
                  {tableDetails?.sampleError ? (
                    <div className="p-4 rounded-[4px] bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/50 text-xs text-rose-700 dark:text-rose-300">
                      <p className="font-bold">Could not fetch sample rows:</p>
                      <p className="mt-1 font-mono text-[11px]">{tableDetails.sampleError}</p>
                    </div>
                  ) : !tableDetails?.sampleRows || tableDetails.sampleRows.length === 0 ? (
                    <div className="py-20 text-center text-slate-400">
                      <TableIcon size={28} className="mx-auto mb-2 opacity-30" />
                      <p className="text-xs font-semibold">Table has no rows or is currently offline</p>
                    </div>
                  ) : (
                    <div className="border border-slate-200 dark:border-slate-800 rounded-[4px] overflow-x-auto max-h-[460px] sidebar-scrollbar">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-100 dark:bg-slate-850 sticky top-0 text-slate-700 dark:text-slate-300 font-extrabold border-b border-slate-200 dark:border-slate-800">
                          <tr>
                            {Object.keys(tableDetails.sampleRows[0]).map((col) => (
                              <th key={col} className="px-3.5 py-2.5 whitespace-nowrap">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                          {tableDetails.sampleRows.map((row, idx) => (
                            <tr
                              key={idx}
                              className={
                                idx % 2 === 0
                                  ? "bg-white dark:bg-[#0b1120]"
                                  : "bg-slate-50/70 dark:bg-[#090e1a]"
                              }
                            >
                              {Object.keys(row).map((col) => (
                                <td
                                  key={col}
                                  className="px-3.5 py-2 whitespace-nowrap font-mono text-[11px] text-slate-600 dark:text-slate-400"
                                >
                                  {row[col] === null
                                    ? <span className="text-slate-300 dark:text-slate-600 italic">NULL</span>
                                    : String(row[col])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              ) : activeDetailTab === "columns" ? (
                /* Sub-tab 2: Columns / Schema */
                <div className="border border-slate-200 dark:border-slate-800 rounded-[4px] overflow-x-auto max-h-[460px] sidebar-scrollbar">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 dark:bg-slate-850 sticky top-0 text-slate-700 dark:text-slate-300 font-extrabold border-b border-slate-200 dark:border-slate-800">
                      <tr>
                        <th className="px-3.5 py-2.5">#</th>
                        <th className="px-3.5 py-2.5">Column Name</th>
                        <th className="px-3.5 py-2.5">Data Type</th>
                        <th className="px-3.5 py-2.5">Max Length</th>
                        <th className="px-3.5 py-2.5">Nullable</th>
                        <th className="px-3.5 py-2.5">Default Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800/80">
                      {tableDetails?.columns.map((c) => (
                        <tr key={c.columnName} className="hover:bg-slate-50 dark:hover:bg-slate-850/50">
                          <td className="px-3.5 py-2 font-mono text-slate-400">{c.ordinalPosition}</td>
                          <td className="px-3.5 py-2 font-bold text-slate-900 dark:text-white font-mono">
                            {c.columnName}
                          </td>
                          <td className="px-3.5 py-2">
                            <span className="px-2 py-0.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 font-mono text-[10px] font-bold border border-blue-200 dark:border-blue-900/40">
                              {c.dataType.toUpperCase()}
                            </span>
                          </td>
                          <td className="px-3.5 py-2 font-mono text-slate-500">
                            {c.maxLength !== null && c.maxLength !== -1 ? c.maxLength : c.maxLength === -1 ? "MAX" : "—"}
                          </td>
                          <td className="px-3.5 py-2 font-semibold">
                            {c.isNullable === "YES" ? (
                              <span className="text-slate-400">YES</span>
                            ) : (
                              <span className="text-emerald-600 dark:text-emerald-400 font-bold">NO</span>
                            )}
                          </td>
                          <td className="px-3.5 py-2 font-mono text-slate-400 truncate max-w-[150px]">
                            {c.defaultValue || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                /* Sub-tab 3: SQL Query Generator */
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-700 dark:text-slate-300">
                      Ready-to-use T-SQL Query:
                    </span>
                    <button
                      onClick={handleCopyQuery}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-[4px] border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 text-slate-700 dark:text-slate-200 text-xs font-bold transition-all cursor-pointer shadow-3xs"
                    >
                      {copiedQuery ? (
                        <>
                          <Check size={12} className="text-emerald-500" />
                          <span>Copied!</span>
                        </>
                      ) : (
                        <>
                          <Copy size={12} />
                          <span>Copy Query</span>
                        </>
                      )}
                    </button>
                  </div>
                  <pre className="p-4 rounded-[4px] bg-slate-900 text-slate-100 font-mono text-xs leading-relaxed border border-slate-800 overflow-x-auto">
                    {generatedQuery}
                  </pre>
                </div>
              )}
            </>
          ) : (
            <div className="py-32 text-center text-slate-400">
              <Layers size={32} className="mx-auto mb-2 opacity-30" />
              <p className="text-sm font-bold text-slate-700 dark:text-slate-300">
                Select a Table to Inspect
              </p>
              <p className="text-xs text-slate-500 mt-1">
                Choose any table from the directory on the left to view schema and preview live rows.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
