export interface BranchMasterItem {
  id: number;
  branchCode: number;
  branchName: string | null;
  shortName: string | null;
  state: string | null;
  gstStateCode: string | null;
  storeGrade: string | null;
  branchPhoneNumber: string | null;
  accntName: string | null;
  accntUserCode: string | null;
  whStoreCode: string | null;
  taxRegion: string | null;
  gstNumber: string | null;
  gstDate: string | null;
  city: string | null;
  pinCode: number | null;
  address: string | null;
  opnDate: string | null;
  clsDate: string | null;
  grade: number | null;
  userStatus: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SchemeReportItem {
  id: number;
  schmType: string | null;
  schmCampNm: string | null;
  schmCampGrp: string | null;
  groupName: string | null;
  itmCode: string;
  startDate: string | null;
  startDay: string | null;
  endDate: string | null;
  endDay: string | null;
  offerType: number | null;
  branchCode: number | null;
  regStatus: string | null;
  createdOn: string | null;
  updatedOn: string | null;
  createdAt?: string;
  updatedAt?: string;
}
