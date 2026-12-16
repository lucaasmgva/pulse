import { cookies } from "next/headers";

export async function readTheme() {
  const choice = (await cookies()).get("pulse-theme")?.value;
  return choice === "dark" || choice === "light" ? choice : "system";
}
