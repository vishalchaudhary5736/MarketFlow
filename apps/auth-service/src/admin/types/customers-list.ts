export type CustomerListType = {
  pageNo: number;
  pageLimit: number;
  search?: string;
  filters?: Record<string, unknown>;
};
