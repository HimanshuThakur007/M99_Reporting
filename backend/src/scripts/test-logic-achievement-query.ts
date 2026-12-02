import fs from "fs";
import path from "path";
import { logicDb, sql } from "../database/external";

async function run() {
  console.log("==========================================================");
  console.log("🔍 TESTING DIRECT LOGIC DB SALES ACHIEVEMENT QUERY");
  console.log("==========================================================\n");

  try {
    // 1. Discover all SL_Head tables
    console.log("Step 1: Discovering SL_Head tables in LOGICDBS99...");
    const tableRes = await logicDb.query<{ TABLE_NAME: string }>(
      "SELECT TABLE_NAME FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_NAME LIKE 'SL_Head%' AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME DESC"
    );

    const availableTables = tableRes.rows.map((r) => r.TABLE_NAME);
    console.log(`Found ${availableTables.length} SL_Head table(s):`, availableTables);

    if (availableTables.length === 0) {
      console.warn("⚠️ No SL_Head tables found in LOGICDBS99.");
      process.exit(1);
    }

    // 2. Select finYear table
    // Can pass via command line: npx ts-node src/scripts/test-logic-achievement-query.ts [finYear] [startDate] [endDate]
    const cliFinYear = process.argv[2];
    
    // Explicitly target sl_head20262027 as requested
    let selectedTable = "sl_head20262027";
    let finYear = "20262027";

    if (cliFinYear) {
      const match = availableTables.find((t) => t.toLowerCase().includes(cliFinYear.toLowerCase()));
      if (match) {
        selectedTable = match;
        const matchNum = match.match(/\d{8}/) || match.match(/\d+/);
        finYear = matchNum ? (matchNum[0].length === 9 && matchNum[0].startsWith("1") ? matchNum[0].slice(1) : matchNum[0]) : cliFinYear;
      }
    } else {
      const found2026 = availableTables.find((t) => t.toLowerCase() === "sl_head20262027");
      if (found2026) {
        selectedTable = found2026;
        finYear = "20262027";
      }
    }

    console.log(`\nStep 2: Selected table: "${selectedTable}" (finYear: "${finYear}")`);

    // 3. Define date range for FY 2026-2027 (Default: 1st Oct to Till Now)
    const startDate = process.argv[3] || "2026-10-01";
    const endDate = process.argv[4] || "2026-11-05";

    console.log(`Date range: ${startDate} to ${endDate}\n`);

    // 4. Run the user's exact query (optimized with voucher pushdown)
    const querySql = `
;WITH
SL_Head_All As (
    Select HD.Vouch_Num, HD.Vouch_Date, HD.Vouch_Code, HD.Branch_Code, HD.Series_Code, HD.Number_,
           HD.Vouch_time, HD.Comm_Calc_Code, HD.Deleted, HD.Stock_Trans, HD.New_Vouch_Num,
           '${finYear}' as FY, 1 as Post_In_Accounts
    FROM SL_Head${finYear} as HD
    WHERE HD.Vouch_Date >= @startDate AND HD.Vouch_Date < @endDate
      AND HD.Deleted = 0
)
,SL_Txn_All As (
    Select TXN.Vouch_Code, TXN.Lot_Code, TXN.Comm_Calc_Code, TXN.Sale_or_SR, TXN.Sa_Subs_Lot,
           '${finYear}' as FY, TXN.Tot_Qty, TXN.Rate,
           TXN.calc_commission, TXN.calc_sp_commission, TXN.calc_rdf, TXN.Calc_Scheme_U, TXN.Calc_Scheme_Rs,
           TXN.calc_spdisc, TXN.calc_tax_1, TXN.calc_tax_3, TXN.calc_sur_on_tax3,
           TXN.Calc_Gross_Amt, TXN.Calc_Round,TXN.Calc_Net_Amt
    FROM SL_Txn${finYear} as TXN
    WHERE EXISTS (SELECT 1 FROM SL_Head_All AS H WHERE H.Vouch_Code = TXN.Vouch_Code)
)
,SL_Head_1_All As (
    Select HD.Vouch_Code, HD.Remarks1, HD.Remarks2, HD.Remarks3, '${finYear}' as FY
    FROM SL_Head1${finYear} as HD
    WHERE EXISTS (SELECT 1 FROM SL_Head_All AS H WHERE H.Vouch_Code = HD.Vouch_Code)
)
SELECT TOP 50
    BM.Branch_Code
   ,HD.Vouch_Code
   ,MAX(BS.Series) AS Bill_Series
   ,HD.number_
   ,HD.Vouch_Date
   ,HD.Vouch_Time
   ,SUM(Txn.Calc_Gross_Amt) As Gross_Amt
   ,SUM(TXN.Calc_Net_Amt) AS Net_Amt
   ,SUM(TXN.Tot_Qty * TXN.Rate) As UDAmt
   ,sum(0 + TXN.calc_commission + TXN.calc_sp_commission + TXN.calc_rdf + TXN.Calc_Scheme_U + TXN.Calc_Scheme_Rs + TXN.calc_spdisc) As Calc_Net_Amt
   ,TXN.Sale_Or_Sr
   ,BM.Branch_Name
   ,'${finYear}' As Fin_Year
   ,HD.New_Vouch_num
   ,'' as Membership_No
   ,'' as First_Name
   ,'' as Last_Name
   ,'' as Mobile_No
   ,'' as EMail
   ,MAX(SLHead1.Remarks1) as Remarks1
   ,MAX(SLHead1.Remarks2) as Remarks2
   ,MAX(SLHead1.Remarks3) as Remarks3
   ,SUM(Txn.calc_tax_3 + Txn.calc_sur_on_tax3) As Tot_Tax3_Amt
   ,0 as sur_on_tax3
   ,SUM(Txn.calc_tax_1) As Tot_Tax1_Amt
   ,sum(case when (CCI.Tax_1_ACT_GST_Type=1 or CCI.Tax_2_ACT_GST_Type=1 or CCI.Tax_3_ACT_GST_Type=1)
        then (case when TXN.sale_or_sr='SL' then TXN.calc_tax_1 else TXN.calc_tax_1*-1 end ) else 0 End) as Tot_CGSTAmt
   ,sum(case when (CCI.Tax_1_ACT_GST_Type=2 or CCI.Tax_2_ACT_GST_Type=2 or CCI.Tax_3_ACT_GST_Type=2)
        then (case when TXN.sale_or_sr='SL' then TXN.calc_tax_1 else TXN.calc_tax_1*-1 end ) else 0 End) as Tot_SGSTAmt
   ,sum(case when (CCI.Tax_1_ACT_GST_Type=3 or CCI.Tax_2_ACT_GST_Type=3 or CCI.Tax_3_ACT_GST_Type=3)
        then (case when TXN.sale_or_sr='SL' then TXN.calc_tax_1 else TXN.calc_tax_1*-1 end ) else 0 End) as Tot_IGSTAmt
   ,SUM(TXN.Tot_Qty) As Tot_Qty
   ,sum(0 + TXN.Calc_Round) As UdNet_Amt_2
   ,HD.Vouch_Num
FROM SL_Txn_All as TXN
   JOIN SL_Head_All as HD
        on TXN.Vouch_Code=HD.Vouch_Code and HD.FY=TXN.FY
        AND HD.Vouch_Date >= @startDate AND HD.Vouch_Date < @endDate
        AND HD.Deleted = 0
   JOIN Comm_Calc_Info as CCI on TXN.Comm_Calc_Code=CCI.Code
   JOIN Branch_Mst as BM on HD.Branch_Code=BM.Branch_Code
   JOIN Comm_Calc_Info As CciBm on HD.Comm_Calc_Code = CciBm.Code
   JOIN Branch_Mst As BM1 on CciBm.ST_Branch_Code=BM1.Branch_Code
        AND (HD.Stock_Trans = 0 OR (HD.Stock_Trans = 1 AND BM1.Show_ST_As_Sale = 1))
   JOIN Bill_ser AS BS on HD.Series_code=BS.Series_Code
   LEFT JOIN SL_Head_1_All as SLHead1 on HD.Vouch_Code=SLHead1.Vouch_Code and HD.FY=SLHead1.FY
GROUP BY
    BM.Branch_Code
   ,HD.Vouch_Code
   ,HD.number_
   ,HD.Vouch_Date
   ,HD.Vouch_Time
   ,TXN.Sale_Or_Sr
   ,BM.Branch_Name
   ,HD.New_Vouch_num
   ,HD.Vouch_Num
Option(RECOMPILE);
    `;

    console.log(`Step 3: Executing Query against LOGICDBS99 table "sl_head${finYear}" (${startDate} to ${endDate})...`);
    console.log("⏳ Querying remote MSSQL server, please wait a moment...");
    const startTime = Date.now();
    const result = await logicDb.query(querySql, { startDate, endDate });
    const duration = Date.now() - startTime;

    console.log(`\n✅ Query executed successfully in ${duration}ms!`);
    console.log(`Total Rows Returned: ${result.rows.length}\n`);

    if (result.rows.length > 0) {
      console.log("--- First 5 Rows (Tabular Preview) ---");
      console.table(
        result.rows.slice(0, 5).map((r: any) => ({
          Branch: r.Branch_Code,
          BranchName: (r.Branch_Name || "").slice(0, 20),
          VouchCode: r.Vouch_Code,
          VouchDate: r.Vouch_Date ? new Date(r.Vouch_Date).toISOString().split("T")[0] : "",
          SaleOrSR: r.Sale_Or_Sr,
          Net_Amt: r.Net_Amt,
          Gross_Amt: r.Gross_Amt,
          Tot_Qty: r.Tot_Qty,
        }))
      );

      console.log("\n--- Full Single Row Data Object ---");
      console.dir(result.rows[0], { depth: null });

      // Save full results to a local file
      const outputPath = path.resolve(__dirname, "raw-query-output.json");
      fs.writeFileSync(outputPath, JSON.stringify(result.rows, null, 2), "utf-8");
      console.log(`\n💾 Full raw query results saved to: ${outputPath}`);
    } else {
      console.log("ℹ️ Query returned 0 rows for the specified date range.");
    }
  } catch (err: any) {
    console.error("\n❌ Query execution failed:", err?.message || err);
  } finally {
    process.exit(0);
  }
}

run();
