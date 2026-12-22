/**
 * Draws the keyboard focus ring only while the keyboard is moving focus, so a
 * mouse user who uses shortcuts never gets one at random. The rule is Survey's
 * own code (src/vendor/survey-feel/focusRingSource.js): change it in Survey,
 * then sync. It writes <html data-focus-ring="pointer|keyboard">, which
 * states.css reads. Typing fields keep their own focus look either way
 * (chrome.css).
 */
import { installFocusRingSource } from "../vendor/survey-feel/focusRingSource.js";

installFocusRingSource();
