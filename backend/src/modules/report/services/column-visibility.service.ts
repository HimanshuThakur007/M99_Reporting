import prisma from "../../../database/prisma";

export const getColumnVisibilityVal = async (key: string) => {
  if (!key) {
    throw new Error("Key is required");
  }

  const preference = await prisma.columnVisibility.findUnique({
    where: { key },
  });

  if (!preference) {
    return [];
  }

  try {
    return JSON.parse(preference.hiddenColumns);
  } catch (err) {
    console.error("Error parsing hiddenColumns for key:", key, err);
    return [];
  }
};

export const saveColumnVisibilityVal = async (key: string, hiddenColumns: string[]) => {
  if (!key) {
    throw new Error("Key is required");
  }

  const valueStr = JSON.stringify(hiddenColumns || []);

  const result = await prisma.columnVisibility.upsert({
    where: { key },
    update: { hiddenColumns: valueStr },
    create: { key, hiddenColumns: valueStr },
  });

  return {
    success: true,
    data: result,
  };
};
