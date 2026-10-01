const stringToBoolean = (value?: string | boolean | null): boolean => {
  if (typeof value === "boolean") {
    return value;
  }
  if (value == null || value === "") {
    return false;
  }
  const normalized = String(value).trim().toLowerCase();
  return normalized === "true" || normalized === "1" || normalized === "yes";
};

export const parserHelper = {
  stringToBoolean,
};
