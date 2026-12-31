export const JHARKHAND_DISTRICTS = [
  "BOKARO",
  "CHATRA",
  "DEOGHAR",
  "DHANBAD",
  "DUMKA",
  "EAST SINGHBHUM",
  "GARHWA",
  "GIRIDIH",
  "GODDA",
  "GUMLA",
  "HAZARIBAGH",
  "JAMTARA",
  "KHUNTI",
  "KODERMA",
  "LATEHAR",
  "LOHARDAGA",
  "PAKUR",
  "PALAMU",
  "RAMGARH",
  "RANCHI",
  "SAHIBGANJ",
  "SERAIKELA KHARSAWAN",
  "SIMDEGA",
  "WEST SINGHBHUM",
] as const;

export const CRIME_TYPES = [
  { value: "THEFT", label: "Theft" },
  { value: "ROBBERY", label: "Robbery" },
  { value: "BURGLARY", label: "Burglary" },
  { value: "MURDER", label: "Murder" },
  { value: "ASSAULT", label: "Assault" },
  { value: "FRAUD", label: "Fraud" },
  { value: "KIDNAPPING", label: "Kidnapping" },
  { value: "DACOITY", label: "Dacoity" },
  { value: "CYBER_CRIME", label: "Cyber Crime" },
  { value: "DRUG_OFFENCE", label: "Drug Offence (NDPS)" },
  { value: "ARMS_ACT", label: "Arms Act Offence" },
  { value: "DOMESTIC_VIOLENCE", label: "Domestic Violence" },
  { value: "SEXUAL_OFFENCE", label: "Sexual Offence" },
  { value: "CHEATING", label: "Cheating / Forgery" },
  { value: "OTHER", label: "Other Offence" },
] as const;

export const ACT_AND_LAW_OPTIONS = [
  { value: "BNS_2023", label: "Bharatiya Nyaya Sanhita (BNS), 2023" },
  { value: "BNSS_2023", label: "Bharatiya Nagarik Suraksha Sanhita (BNSS), 2023" },
  { value: "BSA_2023", label: "Bharatiya Sakshya Adhiniyam (BSA), 2023" },
  { value: "IPC", label: "Indian Penal Code (IPC), 1860" },
  { value: "CRPC", label: "Code of Criminal Procedure (CrPC), 1973" },
  { value: "IEA", label: "Indian Evidence Act (IEA), 1872" },
  { value: "NDPS_ACT", label: "NDPS Act, 1985" },
  { value: "ARMS_ACT", label: "Arms Act, 1959" },
  { value: "IT_ACT", label: "Information Technology Act, 2000" },
  { value: "POCSO_ACT", label: "POCSO Act, 2012" },
  { value: "SC_ST_ACT", label: "SC/ST (Prevention of Atrocities) Act" },
  { value: "EXCISE_ACT", label: "Excise Act" },
  { value: "WILDLIFE_ACT", label: "Wildlife Protection Act, 1972" },
  { value: "MVA", label: "Motor Vehicles Act, 1988" },
  { value: "DV_ACT", label: "Protection of Women from Domestic Violence Act" },
  { value: "OTHER", label: "Other Statutory Act" },
] as const;

export const SECTION_OPTIONS = [
  "BNS_103",
  "BNS_109",
  "BNS_115",
  "BNS_303",
  "BNS_309",
  "BNS_310",
  "BNS_318",
  "BNSS_105",
  "SEC_302",
  "SEC_307",
  "SEC_376",
  "SEC_420",
  "SEC_354",
  "SEC_379",
  "SEC_392",
  "SEC_395",
  "SEC_304",
  "SEC_323",
  "SEC_498A",
  "SEC_506",
  "SEC_34",
  "SEC_120B",
  "NDPS_20",
  "ARMS_25",
  "IT_66D",
  "OTHER",
] as const;

export const PROPERTY_CATEGORY_OPTIONS = [
  "Weapons/Arms",
  "Narcotics",
  "Electronics & Mobile Devices",
  "Vehicles",
  "Currency & Cash",
  "Jewellery & Bullion",
  "Documents & Deeds",
  "Liquor & Excise",
  "Clothing & Biological Exhibits",
  "Tools & Burglary Implements",
  "Forest & Wildlife Produce",
  "Minerals & Coal",
  "Industrial / Scrap Material",
  "Household Goods",
  "Livestock",
  "Digital Storage Media",
  "Other",
] as const;

export const PROPERTY_UNIT_OPTIONS = [
  "Pieces",
  "Units",
  "Kg",
  "Grams",
  "Liters",
  "Milliliters",
  "Packets",
  "Bundles",
  "INR",
  "Boxes",
] as const;

export function formatISTDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

export function formatISTDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export function formatEnumLabel(value: string): string {
  return value.replace(/_/g, " ");
}

export function getPendingAlertCutoffDate(): Date {
  return new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
}

export function getTodayISTIso(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}
