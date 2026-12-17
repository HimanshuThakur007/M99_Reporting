import { api } from "../../../services/api";

export interface QueryParamDef {
  name: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  description: string;
  example?: string;
}

export interface PayloadFieldDef {
  field: string;
  type: string;
  required: boolean;
  defaultValue?: string;
  description: string;
  example?: any;
}

export interface DataSourceTableDef {
  database: string;
  table: string;
  role: string;
  columns?: string;
}

export interface DataSourceInfo {
  summary: string;
  tables: DataSourceTableDef[];
  joins?: string[];
  calculations?: string[];
  filtersAndRules?: string[];
  notes?: string;
}

export interface ApiCatalogItem {
  id?: number;
  module: string;
  name: string;
  method: "GET" | "POST" | "DELETE" | "PUT" | "PATCH";
  endpoint: string;
  description: string;
  queryParams?: QueryParamDef[];
  requestPayload?: PayloadFieldDef[];
  exampleRequest: {
    curl?: string;
    url?: string;
    body?: any;
  };
  exampleResponse: any;
  headers?: Record<string, string>;
  dataSource?: DataSourceInfo;
}

export interface ApiCatalogStats {
  totalApis: number;
  totalModules: number;
  byMethod: {
    GET: number;
    POST: number;
    DELETE: number;
    PUT: number;
    PATCH: number;
  };
  modules: string[];
}

export interface ApiCatalogResponse {
  success: boolean;
  total: number;
  apis: ApiCatalogItem[];
  stats: ApiCatalogStats;
  message?: string;
}

export interface ApiSyncResponse {
  success: boolean;
  syncedCount: number;
  totalCatalog: number;
  message: string;
}

export async function fetchApiCatalog(params: {
  search?: string;
  module?: string;
  method?: string;
} = {}): Promise<ApiCatalogResponse> {
  const query = new URLSearchParams();
  if (params.search) query.append("search", params.search);
  if (params.module) query.append("module", params.module);
  if (params.method) query.append("method", params.method);

  return api.get<ApiCatalogResponse>("/api-catalog", query);
}

export async function triggerSyncApiCatalog(): Promise<ApiSyncResponse> {
  return api.post<ApiSyncResponse>("/api-catalog/sync", {});
}
