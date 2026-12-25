# Job 154: Escher SRO, Wi-Fi access points from a predictive survey (ClickUp 86aebheyx)

- Job: jobs/Escher SRO/. Built Nov 15 on lead c4034192. 14 Pages, job check passes, Issue has no warnings.
- Source: "Helping Arms Floor Plans.pdf", 3 scanned pages from someone else's Wi-Fi survey report ("Projected Access Point Locations", Aruba 505, channels shown per AP, cable lengths "to the assumed network closet"). The ClickUp task is cameras; the floor plans came from a previous quote and hold no camera marks, so the AP design on them is what was rebuilt.
- Built: B01 to B03 (floor 1 at 1" = 30' from its 1/16" bar, floors 2 and 3 at 1" = 20' from their own bars, which are drawn bigger). 29 WAP (W1, model AP-505) at the survey's AP spots, found from the teal channel tags (work/build.py): 10, 10, 9. One closet per floor, stacked, rooms guessed (the survey's "assumed network closet" is not shown).

1. GAP W1 buys both mounts for every AP: AP-MNT-B (15/16" T-rail) and AP-MNT-E (flat surface for a gang box), 29 of each. A Device's ceiling type should pick one (grid = B, hard lid = E), as the Typical's title "Ceiling (Grid and Hard Lid)" already says.
2. GAP No Wi-Fi license line: Aruba AP-505 needs an Aruba Central (Foundation) AP subscription per AP, and the BOM buys none, while Verkada cameras get their license lines. A license rule per AP family (as for Verkada) would close it.
3. GAP A WAP has no field for the survey's radio plan (channel per band, transmit power, antenna orientation). The source tags each AP with channels (1 / 36 / ...); Plot drops it. A Channel field on the Wi-Fi Schedule would carry a predictive survey into the drawings.
4. NOTE The first-floor page is drawn at half the scale of the others (the page includes the site); each Sheet was scaled off its own bar.
5. NOTE Stacked closets are a guess; the survey's cable lengths assume one network closet, so its real spot would change the runs.


## FIXED (lead engineer thread, branch claude/project-thread-bud67g, PR #398)
- 1 FIXED 868b0be7: an Aruba AP buys AP-MNT-E for a hard ceiling (Ceiling Type gypsum, drywall, open...) and AP-MNT-B otherwise.
- 2 FIXED 868b0be7: each new Aruba AP takes one Q9Y60AAE, Central AP Foundation 5-year (a typed Q9Y..AAE line stands).
- 3 OPEN: radio plan fields would be a new stored field.

## FIXED (KAL-606 hand-fix thread, round 3)

3. Fixed. A Wi-Fi access point now keeps the survey's radio plan: `plot device set <job> W-1-01 --channel24 1 --channel5 36 --txPower "12 dBm" --antenna "Omni, down"` (`--channel6` for a 6 GHz radio). A new Wi-Fi Schedule in Section G lists every access point with its Location, Model (the Typical's AP until one is typed), Ceiling Type, a channel per band, transmit power, antenna, switch, Typical and page. Those cells take typing, and Excel or CSV import by Tag, like the other schedules. The 6 GHz column shows only once a 6 GHz channel is typed. The schedule prints only once an access point has a radio plan, so a job with no survey keeps the set it had. Survey tools (Ekahau, Hamina, and the Aruba report on this job) tag each AP with its channels and list power per radio, so these are the fields they hand over. Test: test/rebuild-gaps-154-wifi.test.ts.
