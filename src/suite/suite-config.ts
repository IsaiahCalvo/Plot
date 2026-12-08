export const SURVEY_URL = "https://cvamwtpsuvxvjdnotbeg.supabase.co";
export const SURVEY_KEY = "sb_publishable_TbwXDm3ybv24oQMBMxlUfQ_kcJ_Byrx";
export const SURVEY_ORIGIN = "https://survey.kalvoe.com";
export const WALKTHRU_ORIGIN = "https://walkthru.kalvoe.com";


export function suiteAppOrigin(app: "survey" | "walkthru", nightly: boolean): string {
  if (app === "survey") return nightly ? "https://surveytool-nightly.vercel.app" : SURVEY_ORIGIN;
  return nightly ? "https://walkthu-nightly.vercel.app" : WALKTHRU_ORIGIN;
}
