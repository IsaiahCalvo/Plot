export const SURVEY_URL = "https://cvamwtpsuvxvjdnotbeg.supabase.co";
export const SURVEY_KEY = "sb_publishable_TbwXDm3ybv24oQMBMxlUfQ_kcJ_Byrx";
export const SURVEY_ORIGIN = "https://survey.kalvoe.com";
export const WALKTHRU_ORIGIN = "https://walkthru.kalvoe.com";

/** The Nightlies sit on kalvoe.com too, so the one Kal Voe sign-in covers them (KAL-1057). */
export function suiteAppOrigin(app: "survey" | "walkthru", nightly: boolean): string {
  if (app === "survey") return nightly ? "https://survey-nightly.kalvoe.com" : SURVEY_ORIGIN;
  return nightly ? "https://walkthru-nightly.kalvoe.com" : WALKTHRU_ORIGIN;
}
