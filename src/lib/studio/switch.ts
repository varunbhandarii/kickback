/**
 * The Cockpit is built on AG Studio, a commercial library. Without a licence it
 * may be tried on your own computer, but not offered to the public, so a public
 * copy is built with NEXT_PUBLIC_COCKPIT=off and contains none of that library.
 */
export const cockpitOn = process.env.NEXT_PUBLIC_COCKPIT !== "off";
/** Where the Analyst is: inside the Cockpit, or on its own page. */
export const analystHref = cockpitOn ? "/m/cockpit" : "/m/analyst";
