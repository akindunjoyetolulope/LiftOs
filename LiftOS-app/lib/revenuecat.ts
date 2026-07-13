import { Platform } from "react-native";

const iosApiKey = process.env.EXPO_PUBLIC_REVENUECAT_IOS_API_KEY;
const androidApiKey = process.env.EXPO_PUBLIC_REVENUECAT_ANDROID_API_KEY;

type PurchasesModule = {
  LOG_LEVEL?: {
    WARN?: unknown;
  };
  setLogLevel?: (level: unknown) => Promise<void> | void;
  configure: (config: {
    apiKey: string;
    appUserID?: string;
  }) => Promise<void> | void;
  logIn?: (appUserID: string) => Promise<void> | void;
  logOut?: () => Promise<void> | void;
  getOfferings?: () => Promise<any>;
  purchasePackage?: (pkg: any) => Promise<any>;
  restorePurchases?: () => Promise<any>;
  getCustomerInfo?: () => Promise<any>;
};

let purchases: PurchasesModule | null = null;
let configuredUserId: string | null = null;

function getPurchasesModule(): PurchasesModule | null {
  if (purchases) return purchases;
  try {
    const mod = require("react-native-purchases");
    purchases = (mod.default ?? mod) as PurchasesModule;
    return purchases;
  } catch {
    return null;
  }
}

function getApiKey(): string | null {
  if (Platform.OS === "ios") return iosApiKey ?? null;
  if (Platform.OS === "android") return androidApiKey ?? null;
  return null;
}

export async function configureRevenueCat(userId: string): Promise<boolean> {
  const module = getPurchasesModule();
  const apiKey = getApiKey();
  if (!module || !apiKey) return false;

  if (configuredUserId === userId) return true;

  if (module.LOG_LEVEL?.WARN && module.setLogLevel) {
    await module.setLogLevel(module.LOG_LEVEL.WARN);
  }

  await module.configure({ apiKey, appUserID: userId });
  if (module.logIn) {
    await module.logIn(userId);
  }
  configuredUserId = userId;
  return true;
}

export async function logoutRevenueCat(): Promise<void> {
  const module = getPurchasesModule();
  if (!module) return;
  try {
    if (module.logOut) await module.logOut();
  } finally {
    configuredUserId = null;
  }
}

export async function purchaseProFromCurrentOffering(): Promise<boolean> {
  const module = getPurchasesModule();
  if (!module || !module.getOfferings || !module.purchasePackage) {
    throw new Error("RevenueCat is not configured in this build");
  }

  const offerings = await module.getOfferings();
  const packages = offerings?.current?.availablePackages ?? [];
  if (!Array.isArray(packages) || packages.length === 0) {
    throw new Error("No available Pro package found");
  }

  const preferred =
    packages.find((pkg: any) =>
      String(pkg?.identifier).toLowerCase().includes("monthly"),
    ) ?? packages[0];

  const result = await module.purchasePackage(preferred);
  const customerInfo = result?.customerInfo ?? result;
  const active = !!customerInfo?.entitlements?.active?.pro;
  return active;
}

export async function restoreRevenueCatPurchases(): Promise<boolean> {
  const module = getPurchasesModule();
  if (!module || !module.restorePurchases) {
    throw new Error("RevenueCat is not configured in this build");
  }

  const customerInfo = await module.restorePurchases();
  return !!customerInfo?.entitlements?.active?.pro;
}
