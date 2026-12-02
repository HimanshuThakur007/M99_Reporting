import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { getUploadProgress, uploadStockFile, importLocalStock } from "../api/stockApi";

interface UseStockIngestionProps {
  onSuccess?: () => void;
}

export const useStockIngestion = ({ onSuccess }: UseStockIngestionProps = {}) => {
  const [activeTab, setActiveTab] = useState<"upload" | "local">("upload");
  const [fileType, setFileType] = useState<"stock" | "target" | "monthly_sale" | "day_wise_store_sale" | "store_target">("stock");
  const [file, setFile] = useState<File | null>(null);
  const [localFilePath, setLocalFilePath] = useState("");
  const [clearOld, setClearOld] = useState(false);

  const [ingestionStatus, setIngestionStatus] = useState<{
    type: "success" | "error" | null;
    message: string;
  }>({ type: null, message: "" });

  const [uploadProgress, setUploadProgress] = useState<number>(0);
  const [progressMessage, setProgressMessage] = useState<string>("");

  // Worksheet selection states
  const [sheetNames, setSheetNames] = useState<string[]>([]);
  const [selectedSheetName, setSelectedSheetName] = useState<string>("");
  const [isLoadingSheets, setIsLoadingSheets] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selectedFile = e.target.files[0];
      setFile(selectedFile);
      setIngestionStatus({ type: null, message: "" });
      setUploadProgress(0);
      setProgressMessage("");

      // Automatically read worksheets directly in the browser using exceljs
      if (selectedFile.name.endsWith(".xlsx") || selectedFile.name.endsWith(".xls")) {
        setIsLoadingSheets(true);
        setSheetNames([]);
        setSelectedSheetName("");
        try {
          const arrayBuffer = await selectedFile.arrayBuffer();
          const { default: ExcelJS } = await import("exceljs");

          const workbook = new ExcelJS.Workbook();
          await workbook.xlsx.load(arrayBuffer);
          const sheets = workbook.worksheets.map(w => w.name).filter(name => !!name);
          setSheetNames(sheets);
          if (sheets.length > 0) {
            let defaultSheet = sheets[0];
            if (fileType === "day_wise_store_sale") {
              const dayWise = sheets.find(name => name.trim().toLowerCase() === "day wise store sale");
              defaultSheet = dayWise || sheets[1] || sheets[0];
            }
            setSelectedSheetName(defaultSheet);
          }
        } catch (excelError) {
          console.error("Error reading worksheets from uploaded file:", excelError);
        } finally {
          setIsLoadingSheets(false);
        }
      }
    }
  };

  // Mutation for spreadsheet upload
  const uploadMutation = useMutation({
    mutationFn: async ({ endpoint, formData, onProgress }: { endpoint: string; formData: FormData; onProgress: (p: number) => void }) => {
      return uploadStockFile(endpoint, formData, onProgress);
    },
  });

  // Mutation for server local sync
  const localSyncMutation = useMutation({
    mutationFn: async (payload: { filePath: string; clearOld: boolean }) => {
      return importLocalStock(payload);
    },
  });

  const handleUploadSync = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file) return;

    const importId = "imp_" + Date.now() + "_" + Math.random().toString(36).substring(2, 7);

    setUploadProgress(0);
    setProgressMessage("Uploading spreadsheet payload...");
    setIngestionStatus({ type: null, message: "" });

    let pollInterval: any = null;

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("clearOld", String(clearOld));
      formData.append("importId", importId);
      if (selectedSheetName) {
        formData.append("sheetName", selectedSheetName);
      }

      let endpoint = "/stock/upload";
      if (fileType === "target") endpoint = "/stock/upload-targets";
      if (fileType === "store_target") endpoint = "/stock/upload-store-targets";
      if (fileType === "day_wise_store_sale") endpoint = "/stock/upload-day-wise-store-sales";
      if (fileType === "monthly_sale") endpoint = "/stock/upload-monthly-sale";

      // Start polling backend progress every 500ms
      pollInterval = setInterval(async () => {
        try {
          const pData = await getUploadProgress(importId);
          if (pData && pData.success && pData.percent !== undefined) {
            setUploadProgress((prev) => Math.max(prev, pData.percent));
            if (pData.message) {
              setProgressMessage(pData.message);
            }
          }
        } catch {
          // Ignore transient poll errors
        }
      }, 500);

      const json = await uploadMutation.mutateAsync({
        endpoint,
        formData,
        onProgress: (percent) => {
          const scaledPercent = Math.min(20, Math.round(percent * 0.2));
          setUploadProgress((prev) => Math.max(prev, scaledPercent));
          if (percent < 100) {
            setProgressMessage(`Uploading spreadsheet payload (${percent}%)...`);
          } else {
            setProgressMessage("Processing & Ingesting Database Stream...");
          }
        },
      });

      if (pollInterval) clearInterval(pollInterval);

      let successMsg = `Successfully imported ${json.totalImported ? json.totalImported.toLocaleString() : 0} records from Excel!`;
      if (fileType === "target") {
        successMsg = `Successfully imported Target Configuration for month ${json.targetConfig?.monthYear || ""}!`;
      } else if (fileType === "store_target") {
        successMsg = `Successfully imported ${json.count || 0} Store Targets for ${json.monthYear || ""} (${json.periodName || ""})!`;
      } else if (fileType === "day_wise_store_sale") {
        successMsg = `Successfully imported Day Wise Store Sale records for month ${json.monthYear || ""}!`;
      } else if (fileType === "monthly_sale") {
        successMsg = `Successfully imported ${json.totalImported ? json.totalImported.toLocaleString() : 0} Monthly Sale & Opening Stock records from Excel!`;
      }

      setIngestionStatus({
        type: "success",
        message: successMsg,
      });
      setFile(null);
      setSheetNames([]);
      setSelectedSheetName("");
      setUploadProgress(100);
      setProgressMessage("Ingestion Completed 100%");

      // Reset input element
      const fileInput = document.getElementById("excel-file-input") as HTMLInputElement;
      if (fileInput) fileInput.value = "";

      if (onSuccess) onSuccess();
    } catch (err: any) {
      if (pollInterval) clearInterval(pollInterval);
      setIngestionStatus({
        type: "error",
        message: err.message || "Error occurred during spreadsheet ingestion.",
      });
    } finally {
      if (pollInterval) clearInterval(pollInterval);
    }
  };

  const handleLocalSync = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!localFilePath.trim()) return;

    setUploadProgress(0);
    setProgressMessage("Processing server directory file...");
    setIngestionStatus({ type: null, message: "" });

    try {
      const json = await localSyncMutation.mutateAsync({
        filePath: localFilePath.trim(),
        clearOld,
      });

      setIngestionStatus({
        type: "success",
        message: `Successfully imported ${json.totalImported.toLocaleString()} records from server file!`,
      });
      setUploadProgress(100);
      setProgressMessage("Ingestion Completed 100%");
      setLocalFilePath("");
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setIngestionStatus({
        type: "error",
        message: err.message || "Error occurred during server file ingestion.",
      });
    }
  };

  const isIngesting = uploadMutation.isPending || localSyncMutation.isPending;

  return {
    activeTab,
    setActiveTab,
    fileType,
    setFileType,
    file,
    setFile,
    localFilePath,
    setLocalFilePath,
    clearOld,
    setClearOld,
    isIngesting,
    uploadProgress,
    progressMessage,
    ingestionStatus,
    setIngestionStatus,
    handleFileChange,
    handleUploadSync,
    handleLocalSync,
    sheetNames,
    setSheetNames,
    selectedSheetName,
    setSelectedSheetName,
    isLoadingSheets,
  };
};
