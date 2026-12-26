import type {
  DataType,
  InterceptorLike,
  Adapter,
  RequestConfig,
  UnifiedInterceptor,
  Response,
  HttpMethod,
  ResponseType,
} from '@jswork/universal-request-core';

export type {
  DataType,
  InterceptorLike,
  Adapter,
  RequestConfig,
  UnifiedInterceptor,
  HttpMethod,
  ResponseType,
};

// 响应类型别名：避免和 DOM 全局 Response 撞名
export type HttpResponse<T = any> = Response<T>;

// 分阶段拦截器契约：在 UnifiedInterceptor 基础上把对应阶段的方法收成必填
export type RequestInterceptor = UnifiedInterceptor & {
  request: (config: RequestConfig) => RequestConfig | Promise<RequestConfig>;
};

export type ResponseInterceptor = UnifiedInterceptor & {
  response: (res: HttpResponse) => HttpResponse | Promise<HttpResponse>;
};

export type ErrorInterceptor = UnifiedInterceptor & {
  error: (err: any) => any;
};

// DSL 里的 method 大小写都允许，拼错直接报类型错误
export type HttpSchemaMethod = HttpMethod | Lowercase<HttpMethod>;

// DSL 叶子接口：name: [method, path, config?]
export type HttpSchemaLeaf = [
  method: HttpSchemaMethod,
  path: string,
  config?: Partial<RequestConfig>
];

// 叶子记录的键值对
export interface HttpSchemaLeafRecord {
  [key: string]: HttpSchemaLeaf;
}

// 资源定义
export interface ResourceDef {
  name: string;
  prefix?: string;
  only?: string[];
  except?: string[];
}

// DSL 项目节点（分组或叶子）
export interface HttpSchemaItem {
  type?: string;         // 业务类型标识，继承自分组
  request?: [string, DataType];
  baseURL?: string;
  prefix?: string;
  suffix?: string;
  config?: Partial<RequestConfig>;
  resources?: (string | ResourceDef)[];
  items?: HttpSchemaItems;
}

// 二态 items：数组=子分组节点；对象=接口叶子
export type HttpSchemaItems = HttpSchemaItem[] | HttpSchemaLeafRecord;

// DSL 顶层配置
export interface HttpSchemaConfig {
  baseURL?: string;
  request?: [string, DataType];
  config?: Partial<RequestConfig>;
  items?: HttpSchemaItems;
}

// 解析后的扁平接口项
export interface ApiItem {
  id: string;
  key: string;
  type?: string;        // 业务类型标识，继承自分组
  method: HttpSchemaMethod;
  fullPath: string;
  dataType: DataType;
  baseURL: string;
  config?: Partial<RequestConfig>;
}

// http-schema 选项
export interface HttpSchemaOptions {
  baseURL?: string;
  dataType?: DataType;
  adapter?: Adapter;
  interceptors?: InterceptorLike[];
  transformResponse?: (res: HttpResponse) => any;
  resolveType?: (data?: any, options?: Record<string, any>) => string;  // 运行时路由函数
}

// 生成的 api 函数签名
// 调用签名自带泛型：api.tasks_list<Task[]>({ id }) 直接标注返回数据，省掉 as Promise<Task[]>
export interface ApiFunction<TRes = any, TData = any> {
  <R = TRes>(data?: TData, options?: Record<string, any>): Promise<R>;
}

// 完整 api 实例类型
export type ApiInstance = Record<string, ApiFunction> & {
  typed: (key: string) => ApiFunction;
};
