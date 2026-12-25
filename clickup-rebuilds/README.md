# ClickUp rebuilds: 20 projects through Plot

ClickUp is READ-ONLY. Source: ClickUp "Sales Engineering > List" (list 901307825831).
Jobs root for the plot CLI: PLOT_JOBS_ROOT=/mnt/project-files/clickup-rebuilds/jobs
Originals: /mnt/project-files/clickup-rebuilds/NN-name/originals/ (ClickUp download URLs are single-use: curl them at once)
Gap log: /mnt/project-files/clickup-rebuilds/gaps/NN-name.md. Shared Plot bugs go to the hub thread "Rebuild 20 ClickUp projects in Plot" (branch claude/clickup-rebuilds).
Recipe: repo docs/agents/plot-for-agents.md, "Rebuild an existing set (AI-pointed)", and .claude/skills/plot/SKILL.md.

ClickUp connector daily cap: 300 calls per workspace per day. It was hit on 2026-11-02 ~21:14 UTC (resets ~21 h later). Download only what you need; one get_task with include ["attachments","description"], then downloads.

## The 20 (all "design complete"; check attachments first, swap a thin one for a spare)
1. Davion Inc, 2 Progress Rd (86ahqdwbm) - hub thread. Visio + PDF, 3 calculators, SOW, permit set, AC door plan.
2. River Edge Commercial Office, ButterflyMX Intercom (86akhjvq5)
3. Maria L Varisco, Cameras (86ak4108t)
4. Cape May Police Dept, Cameras/AC/Solar (86aj9pvew)
5. Avon by the Sea, AC/Paging/Phones (86aj6mkvz)
6. Noor-Ul-Iman School, Verkada Cameras (86aj24x7j)
7. Somerset County AC Addon Phase 1 (86aj0gdce)
8. Kent Place School, AC/Intercom/PA/Clocks (86ahdnh7n)
9. Specialty Steel Treating, CT (86agv19wm)
10. Manchester HS Locker Room Wireless Locks (86agn49ha)
11. Camden Academy Charter, Verkada + Gridless Cameras (86ageg5mj)
12. Hillsdale George G. White MS, AC + Intercom/Visitor (86ag83194)
13. Englewood Parks (86ag2yjng)
14. Porcelanosa, Cameras (86afxk05h)
15. Hackley School, Verkada AC (86acukapg)
16. Morristown Camera System (86aadczwp)
17. Curious Children Child Care, Cams/AC/LENS/Paging (86a8u3u6v)
18. Middletown Twp Senior Center, Verkada Cameras + AC (86a8tct61)
19. Watchung Hills Regional HS (86a9rxp3u)
20. South Amboy Public Schools, Access Control (86a900j5x)
Spares: Saddle River Day School Paging (86ac9wx7m), New Hartford Access Control (86a9tpp35), Mountain Side Verkada Alarm (86agrafx8), Fort Lee BOE Paging (86adr5fdu), St. Leos Lincroft AC (86aa6vkw6).

## Shared fixes the hub owns (don't duplicate)
- Verkada intrusion line (BP52, BE32, BR11, BZ32, BK22, wired door contacts): Plot has no alarm Blocks; only a Honeywell VISTA typical (M6). Hub builds it.

## Jobs 29 and 30 (added 2026-11-12, thread "continue everything")
29. Rahway, Franklin ES Pre-K Conversion, network drops (86ahjxmev, FES half) - folder 29-rahway-franklin, job "Rahway Franklin ES", gaps/29-rahway-franklin.md. Architect's vector CAD set, 5 plan Sheets, 15 pages.
30. Rahway, Roosevelt ES Pre-K Conversion, network drops (86ahjxmev, RES half) - folder 30-rahway-roosevelt, job "Rahway Roosevelt ES", gaps/30-rahway-roosevelt.md. Architect's vector CAD set, 4 plan Sheets, 13 pages.
Checked and left as spares: Immaculate Conception School Paging (86acumvyu: one floor plan PDF, 258 KB, not opened), Manchester Phase 3 AC (86ag82z4a: Visio + PDF diagram + AC calculator). No attachments: South River ELC Building 2 (86a8tftzg).

## Jobs 31 and 32 (added 2026-11-12, thread "continue everything")
31. Alpine Learning Center, Verkada access control update (86adv4rff) - folder 31-alpine-learning, job "Alpine Learning Group", gaps/31-alpine-learning.md. EDC Visio design on raster plans (two true 1/8", one aligned, one NTS), 4 plan Sheets, 18 pages. Took the place of Immaculate Conception School Paging (86acumvyu): its one attachment is five small raster floor plans with no device marks, scale or scope (kept in 31-immaculate-conception/originals/).
32. Manchester Regional HS Phase 3 access control (86ag82z4a) - folder 32-manchester-phase3, job "Manchester HS Phase 3", gaps/32-manchester-phase3.md. Same school as job 10; its own job.
Checked, nothing to build from: Wake Tech CC (86adbg5nd: two quote PDFs and a calc, no plan), Pennington Paging (86adw38p3: no attachments), Winston School (86a8w4g1k: none), Woodland Twp (86a95hnr0: one cell report PDF), Rahway Roosevelt 1 door (86adw997u: three photos).

## Jobs 33 and 34 (added 2026-11-12, thread "continue everything")
Both come from the "Intake Form" ClickUp list (901312665425), picked because the attachments hold vector architect plans plus an EDC camera layout and estimate.
33. Hoboken School District, Jackson Street Pre-K new building, cameras (86achdvt1) - folder 33-hoboken-jackson-st, job "Hoboken Jackson St Pre-K", gaps/33-hoboken-jackson-st.md. Architect's vector CD set (A1.11, A1.12), 2 plan Sheets (B01 at 3/32", B02 at 1/4" cropped to Lobby #2), 6 cameras, 9 pages (G01 taken out of the set in look pass 22). Access control, paging, alarms and LENS are on the task but have no device plan, so they are not built.
34. Clifton Blue Academy, cameras (86acuqg49) - folder 34-clifton-blue-academy, job "Clifton Blue Academy", gaps/34-clifton-blue-academy.md. Architect's vector sheet A-1 (basement, first, second floor), 3 plan Sheets at 3/16", 40 cameras, 17 pages.
Checked and left: East Brunswick MCVTS additional cameras (86aajttxc: raster System Surveyor layout only, file kept in spare-east-brunswick-mcvts/originals/), Morris Hills Regional (86a913n2t: scope documents only), Adelphi University (86ajkcq44: Visio and calculator, campus, floor plans not checked). Vector plans seen but not used: OneKey LLC Mt Vernon all systems (17tn9e9f7nz), Our World Neighborhood Charter School (17tn9e9vz5c), Clifton Blue Academy Access Control (86ac0ndka, same A-1 sheet as job 34), City of Elizabeth Gym AV (17tn9e9kuma), St. John's Tenafly (17tn9ea035n, Visio).

## Jobs 35 and 36 (added 2026-11-12, thread "continue everything")
Both from the "Intake Form" list, picked for vector architect plans plus a clear device scope in a system not yet shown on a CAD plan.
35. Clifton Blue Academy, access control and intrusion (86ac0ndka) - folder 35-clifton-access-control, job "Clifton Blue Academy Access Control", gaps/35-clifton-access-control.md. Architect's vector sheet A-1 (same sheet as job 34), 2 plan Sheets (3/16" and 1/4"), Verkada TD33 intercom doors with maglocks and a wireless BP32 alarm, 15 pages (14 before look pass 26).
36. Rutgers Preparatory School, LENS-IP lockdown strobes (86ajd9dff) - folder 36-rutgers-prep-lens, job "Rutgers Prep LENS-IP", gaps/36-rutgers-prep-lens.md. Architect's vector occupancy plan O-103, 3 plan Sheets (1" = 20', 3/32", 1/8"), 1 base, 1 expansion, 11 strobes, 9 pages. Only design sheet MAP-3 is built; MAP and MAP-2 (other buildings, poles) are left.
Checked and left (raster plans or no plan; Ladacin paging and Haledon Municipal since built as jobs 99 and 98), Jackson Township Construction Office (86ahy3m92: A-3 is a scan), Harrington Park (86ak3y5z7: layout export only), Glen Ridge Library (17tn9e9e71e: no plan), City of Linden PAL (17tn9e9vzap: Visio/PDF, not downloaded), Gil St Bernard (17tn9e9wppw: photos only). Seen earlier with vector plans and still unused: OneKey LLC Mt Vernon (17tn9e9f7nz), Our World Neighborhood Charter School (17tn9e9vz5c).

## Job 37 (added 2026-11-12, finished 2026-11-13)
37. OneKey LLC, The Millennial, 135 N High Street, Mount Vernon NY, all systems (17tn9e9f7nz) - folder 37-onekey-mt-vernon, job "OneKey Mt Vernon", gaps/37-onekey-mt-vernon.md. Six-storey apartments plus roof, 7 plan Sheets at 1/4" on the electrician's plan with the electrician's black ink stripped (work/strip_black.py), 144 Devices, 34 pages.

## Job 38 (added 2026-11-13)
38. St. John's Tenafly, Verkada option, cameras and access control (17tn9ea035n) - folder 38-st-johns-tenafly, job "St Johns Tenafly", gaps/38-st-johns-tenafly.md. Raster scans (ground + mezzanine, lower floor, church blueprint) pulled from the EDC design, 64 Devices with the design's tags and aims, two new door Typicals (TD53 + maglock; maglock + push button, no REX), 22 pages.

## Job 39 (added 2026-11-13)
39. City of Elizabeth recreation center, gym sound system (17tn9e9kuma) - folder 39-elizabeth-gym-av, job "Elizabeth Gym AV", gaps/39-elizabeth-gym-av.md. Electrical engineer's vector E-100 (letter print) at 3/32", 9 sound Devices, sound cabinet, 9 pages.

## Job 40 (added 2026-11-14)
40. Adelphi University Garden City campus, Verkada access control allowance (86ajkcq44) - folder 40-adelphi, job "Adelphi University", gaps/40-adelphi.md. EDC's one-sheet campus map + 30-building controller schedule: one panel room and ACP per building at its map tag, 348 schedule-only doors on an existing-hardware Typical, 13 gate AC12s, 99 pages. Plot's controller picks match the design on 28 of 29 buildings (SWL: design puts 17 doors on one 16-door AC62).

## Job 41 (added 2026-11-14)
41. Middlesex County Magnet Schools East Brunswick, additional cameras (86aajttxc) - folder 41-east-brunswick-mcvts, job "East Brunswick MCVTS", gaps/41-east-brunswick-mcvts.md. System Surveyor export with markers flattened into the plan picture: markers stripped by script, 10 cameras at the survey's spots (two existing domes relocated, one left), 2 IDFs, 13 pages. Built on integration head 70c56c53 (PR #368 fixes in); later jobs use it too.

## Job 42 (added 2026-11-14)
42. Our World Neighborhood Charter School PA (17tn9e9vz5c) - folder 42-our-world-charter, job "Our World Charter", gaps/42-our-world-charter.md. No EDC design existed (presales ask for speaker markup): architect's vector plans, 61 Nyquist IP speakers placed per room/corridor rule, 6 zones, 19 pages.

## Job 43 (added 2026-11-14)
43. Greenwich Township PD and Court cameras (17tn9e9p8v2) - folder 43-greenwich-pd, job "Greenwich Twp PD", gaps/43-greenwich-pd.md. Four System Surveyor layouts with vector markers: 16 Verkada cameras read by script (spots, models, aims), 1F, 2F, courtroom sketch, 14 pages. Built on 0f45956b (hub fixes branch, for pathway --continues).

## Job 44 (added 2026-11-14)
44. Paramus Public Schools camera poles (17tn9e9qk92) - folder 44-paramus-poles, job "Paramus Schools Poles", gaps/44-paramus-poles.md. Two System Surveyor aerials: per school an IDF, a pole enclosure (NetWay5BTWPX), a Viper 150 radio pair, owner cameras (LPR + companion; CH52-E) and AP, 16 pages.

## Job 45 (added 2026-11-14)
45. Livingston BOE intercoms (17tn9e9tf1u) - folder 45-livingston-boe, job "Livingston BOE", gaps/45-livingston-boe.md. No plan: two TD53 doors (one new HES 9500 strike, one reused lock) and an iPad desk station, on the Schedule only with door photos; 9 pages.

## Job 46 (added 2026-11-14)
46. Township of Washington Public Library (17tn9e9hzp0) - folder 46-washington-twp-library, job "Washington Twp Library", gaps/46-washington-twp-library.md. Exit-plan picture, NTS: 23 Verkada cameras, 4 doors on an AC42 (two maglock vestibule doors), BP42 alarm with BK22 and two BR33 plus a WH52 hub; 19 pages.

## Job 47 (added 2026-11-14)
47. Luxfer Technologies, Mel Chemical (17tn9e9nr2h) - folder 47-luxfer, job "Luxfer Mel Chemical", gaps/47-luxfer.md. Scanned site plan, NTS: 14 Hanwha cameras (domes, fisheyes, two- and four-lens) on retyped library Typicals; 12 pages.

## Job 48 (added 2026-11-14)
48. PIK Respite Center, Rockaway (17tn9e9vcpz) - folder 48-pik-rockaway, job "PIK Respite Rockaway", gaps/48-pik-rockaway.md. Phone photo of a printed plan, flattened by script, NTS: 7 CM42, BP32, two QM11-W wireless motion sensors; 11 pages.

## Job 49 (added 2026-11-14)
49. Collins House, Bloomfield (17tn9e9y5p8) - folder 49-bloomfield-collins, job "Bloomfield Collins House", gaps/49-bloomfield-collins.md. Architect's A2 at printed scale: 4 CH53-E corner multisensors (R13), 5-year licenses; 9 pages.

## Job 50 (added 2026-11-14)
50. Daybright Financial, Matawan (17tn9e9v6ma) - folder 50-daybright, job "Daybright Financial", gaps/50-daybright.md. Highlighted scan, NTS: 4 TK74 intercom doors, 6 iPads, AC12 door, 2 cameras, BP42/BK22/WH52, SV21; 17 pages.

## Job 51 (added 2026-11-14)
51. Township of Wyckoff, Community Park cameras (17tn9e9exvh) - folder 51-wyckoff-park, job "Wyckoff Community Park", gaps/51-wyckoff-park.md. Aerial, NTS: 3 CD63-E, CD43-E, CH63-E, Viper i11t/i12rp/i11r link, 2 NetWay pole enclosures, Aruba 1960 in the park building; 13 pages.

## Job 52 (added 2026-11-14)
52. Eastern Christian School, church parking lot cameras (17tn9e9m06c) - folder 52-eastern-christian, job "Eastern Christian Church Parking", gaps/52-eastern-christian.md. Aerial, NTS: 2 CD63-E on a light pole, Viper i11t/i11r link to the school, NetWay pole enclosure; 10 pages.

## Job 53 (added 2026-11-14)
53. Montgomery Township DPW cameras (17tn9e9g78p) - folder 53-montgomery-dpw, job "Montgomery DPW", gaps/53-montgomery-dpw.md. Aerial, NTS: 4 CH63-E on corner mounts, 1 CB52-E at the driveway, IDF in Building 14 (my pick); 9 pages.

## Job 54 (added 2026-11-14)
54. Borough of Harrington Park, municipal building cameras and intercom (86ak3y5z7) - folder 54-harrington-park, job "Harrington Park", gaps/54-harrington-park.md. Survey photo of the front (no plan): CF83-E, CH53-E, TD63 door, desk station, basement IDF; 10 pages, check 10/11 (cones on a photo).

## Job 55 (added 2026-11-14)
55. Township of Denville, downtown cameras (86ak59dv0) - folder 55-denville, job "Denville Downtown", gaps/55-denville.md. Aerial, NTS: 17 CB63-TE, 10 CD63-E, 3 CH63-E on light poles, each on a GW31-E Wi-Fi gateway (no cabling); 9 pages.

## Job 56 (added 2026-11-14)
56. Township of Riverton, municipal, police, fire and grandstand cameras (86akafu9v) - folder 56-riverton, job "Riverton Twp", gaps/56-riverton.md. Hand-sketch photo (B01) and grandstand photo (B02): 13 cameras and a TD53, four closets; 17 pages, check 10/11 (cones on a photo).

## Job 57 (added 2026-11-14)
57. Borough of West Milford, Bubbling Springs Park cameras (86abama5y) - folder 57-west-milford-park, job "West Milford Park", gaps/57-west-milford-park.md. Flattened aerial, NTS: 2 CD63-E on the lifeguard building, 3 CH52-E on poles, 2 CB52-E and a CH52-E on cellular GC31 poles, 2 Viper links to NetWay pole enclosures; 13 pages.

## Job 58 (added 2026-11-14)
58. Onsight Healthcare, Hospital Plaza LPR cameras (17tn9e9tnxh) - folder 58-onsight-lpr, job "Onsight Hospital Plaza", gaps/58-onsight-lpr.md. Isaiah's own Option 1 design on an oblique aerial, NTS: 2 CR63-E (one on an existing light pole with AC adapter, one solar on a new pole); 7 pages.

## Job 59 (added 2026-11-14)
59. Waldo International School, two-door intercom replacement (17tn9e9tnu9) - folder 59-waldo, job "Waldo School", gaps/59-waldo.md. Isaiah's own design on a vector plan, NTS: 2 TD63 on relays into the existing ACM8, reception iPad, existing door hardware; 9 pages.

## Job 60 (added 2026-11-14)
60. Loki 3PL warehouse, wireless intrusion alarm (17tn9e9rz2k) - folder 60-loki-3pl, job "Loki 3PL", gaps/60-loki-3pl.md. Isaiah's own design, NTS: 28 QC11 contacts, BP32, BK22, WH52, new JL681A switch; 11 pages. (Michels & Waldron 17tn9e9f8n9 skipped: discovery notes only, no design files.)

## Job 61 (added 2026-11-14)
61. Herno retail store, Belmont Park Village (86akgzyjb) - folder 61-herno, job "Herno Belmont Park", gaps/61-herno.md. Isaiah's own two-floor design, NTS: 7 CM42, CD53, BP52, BK22, 5 BR13, EDC switch in the GC's rack; 14 pages. First job built on df9aae89.

## Job 62 (added 2026-11-14)
62. Wholesale bakery (86ak5ygkq) - folder 62-boogie-bakery, job "Boogie Bakery", gaps/62-boogie-bakery.md. Isaiah's own design: 18 Verkada cameras on two floors, one AC12 door, audio intercom, customer switch; 17 pages. Scale guessed from door swings (1" = 16'-0").

## Job 63 (added 2026-11-14)
63. Hopatcong PD Animal Shelter (86aam6fnk) - folder 63-hopatcong-pd, job "Hopatcong Animal Shelter", gaps/63-hopatcong-shelter.md. One site of a six-site design: 6 Verkada cameras, 3 Viper radios, 2 NetWays, aerial site plan plus two enlarged plans; 17 pages. Other sites (Modick Park, Skate Park, Senior Center, PD HQ) are in the same design and calculators.

## Job 64 (added 2026-11-14)
64. Hopatcong PD Senior Center (86aam6fnk, second site) - folder 63-hopatcong-pd/work/senior, job "Hopatcong Senior Center", gaps/64-hopatcong-senior.md. 10 Verkada cameras, one radio link to the dining structure; 14 pages. Plot caught the design's 9 drops on an 8-port switch.

## Job 65 (added 2026-11-14)
65. Hopatcong PD Skate Park / Hockey Rink (86aam6fnk, third site) - folder 63-hopatcong-pd/work/skate, job "Hopatcong Skate Park", gaps/65-hopatcong-skate.md. One CB62-E on a pole at the PD/DPW shop; 8 pages.

## Job 66 (added 2026-11-14)
66. Hopatcong PD Modick Park (86aam6fnk, fourth site) - folder 63-hopatcong-pd/work/modick, job "Hopatcong Modick Park", gaps/66-hopatcong-modick.md. Two pole CH52-E and a three-radio link from the PD; 15 pages. Left in this task: PD HQ (page 8 floor plan, PD HQ calculator).

## Job 67 (added 2026-11-14)
67. Hopatcong PD Headquarters (86aam6fnk, fifth and last site) - folder 63-hopatcong-pd/work/pdhq, job "Hopatcong PD Headquarters", gaps/67-hopatcong-pdhq.md. 20 conversions plus 2 new CH52-E and a CC500 for 27 existing cameras; spots guessed from camera names; 12 pages.

## Job 68 (added 2026-11-14)
68. Trenton Public Schools, Cadwalader School demo (86ad7mv7v) - folder 68-trenton-demo, job "Trenton Cadwalader School", gaps/68-trenton-cadwalader.md. 13 Verkada cameras, BZ11 horn, TD33 intercom; 14 pages. Central High School (page 1 of the same design) not built yet.

## Job 69 (added 2026-11-14)
69. Trenton Public Schools, Central High School demo (86ad7mv7v page 1) - folder 68-trenton-demo/work/chs, job "Trenton Central High School", gaps/69-trenton-chs.md. 19 Verkada cameras, BZ11 horn, TD53 intercom; 2 plan sheets, 15 pages.

## Job 70 (added 2026-11-14)
70. Covenant House, Atlantic City (86aby40h4) - folder 70-covenant-house, job "Covenant House", gaps/70-covenant-house.md. 29 i-PRO cameras on 3 floors, Aiphone IX door stations, desk-released strikes, gate contacts and horns; 21 Pages.

## Job 71 (added 2026-11-14)
71. Mountain Lakes BOE, Wildwood Elementary School (17tn9e9uy8x) - folder 71-mountain-lakes, job "Wildwood Elementary School", gaps/71-wildwood.md. 33 i-PRO cameras, 7 Mercury card reader doors (HID MT15), 19 door contacts, Aiphone IX-DV, MDF + IDF 1; 21 Pages. High School and Lake Drive (same task) next.

## Job 72 (added 2026-11-14)
72. Mountain Lakes BOE, Mountain Lakes High School (17tn9e9uy8x, design.pdf page 1) - folder 71-mountain-lakes, job "Mountain Lakes High School", gaps/72-mountain-lakes-hs.md. 63 i-PRO cameras, 9 card reader doors, 19 door contacts, 2 IX-DV, MDF + 2 IDFs; 22 Pages.

## Job 73 (added 2026-11-14)
73. Mountain Lakes BOE, Lake Drive School (17tn9e9uy8x, design.pdf page 3) - folder 71-mountain-lakes, job "Lake Drive School", gaps/73-lake-drive.md. 26 i-PRO cameras on 3 floors, 3 card reader doors, 3 door contacts, IX-DV, one MDF with the district NVR; 17 Pages. Briarcliff AC (ac-design.pdf in the same folder) is another school's design and is not built.

## Job 74 (added 2026-11-14)
74. Ladacin Networks, Schroth School (86aacxhb7) - folder 74-ladacin-schroth, job "Schroth School", gaps/74-ladacin-schroth.md. 7 Verkada exterior cameras, a lot pole on a Viper radio link with a PC10-30 enclosure; 14 Pages.

## Job 75 (added 2026-11-14)
75. Plumsted MUA, Plumsted Municipal Building (86ajd0tzz) - folder 75-plumsted-mua, job "Plumsted MUA", gaps/75-plumsted-mua.md. 4 Verkada CM42, AC12 with 2 AL54 wireless locks, BP32 alarm with BK22 and 2 BR33; plan is a phone photo, NTS; 15 Pages.

## Job 76 (added 2026-11-14)
76. Gamer's Choice (86ajvaefp) - folder 76-gamers-choice, job "Gamers Choice", gaps/76-gamers-choice.md. 16 CD53 + 9 CM42, 4 U6-Pro APs, one maglock door on an AC12, BP32 + BK22 + 3 QC11-W, UniFi MDF; 20 Pages.

## Job 77 (added 2026-11-14)
77. Manasquan DPW camera addition (86ahkrf3g) - folder 77-manasquan-dpw, job "Manasquan DPW", gaps/77-manasquan-dpw.md. CD53-E + CY53-E flat on the office building's wall, JL681A on the MDF shelf; 9 Pages.

## Job 78 (added 2026-11-14)
78. Sterling High School (86ad12hk6) - folder 78-sterling-hs, job "Sterling High School", gaps/78-sterling-hs.md. 20 Verkada doors (4 AC42, 8 AC12, TD53 intercom, AL54 + WH32) on HS and BOE, 8 SV25; 24 Pages.

## Job 79 (added 2026-11-14)
79. Perth Amboy Marina (86ae9xacw) - folder 79-perth-amboy-marina, job "Perth Amboy Marina", gaps/79-perth-amboy-marina.md. 13 Verkada exterior cameras (CB62-TE, CY63, CH63 corner/pole, 2 CP52 PTZ) on an aerial, 2 NanoStation PTP links, reused Cat6; 14 Pages.

## Job 80 (added 2026-11-14)
80. Lake Parsippany FD, District 3 firehouse (86ad5xvf9) - folder 80-lake-parsippany-fd, job "Lake Parsippany FD", gaps/80-lake-parsippany-fd.md. 27 Hanwha cameras (17 QNV-C8011R, 9 QNV-6082R1, 1 QNF-C9010) on 2 floor plans + aerial, XRN-3220B2 NVR, 24 reused cables; 14 Pages.

## Job 81 (added 2026-11-14)
81. Montgomery Township Community Center (86af9ygk6) - folder 81-montgomery-cc, job "Montgomery Community Center", gaps/81-montgomery-cc.md. 2 CD63-E + 1 CY53-E on an aerial, one wireless Schlage NDE ENGAGE door on an AC12 with a GWE hub (unplaced); 14 Pages.

## Job 82 (added 2026-11-14)
82. St. Philip & St. James Church, church/rectory + Mercy Hall (86ahac4kq) - folder 82-st-philips, job "St Philip and St James", gaps/82-st-philips.md. 31 Verkada cameras (CM42, CD53, CD63, CD43-E, 5 CH53-E, 2 CF83-E), 2 TD52 intercoms, 5 PoE++ injectors, on the parish's own vector plans; 18 Pages.

## Job 83 (added 2026-11-14)
83. Bunge, Kearny facility (86ae8jcgn) - folder 83-bunge, job "Bunge Kearny", gaps/83-bunge.md. 22 Verkada exterior cameras (12 CY63-E), 6 BZ11 voice-down horns, TD33 gate intercom, from a Verkada Command Site Planner screenshot; 16 Pages.

## Job 84 (added 2026-11-14)
84. Louis Bay 2nd Public Library, Hawthorne (86acdgabr) - folder 84-hawthorne-library, job "Hawthorne Library", gaps/84-hawthorne-library.md. 32 Verkada cameras from an EDC Visio design, 13 Pages, check passes.

## Job 85 (added 2026-11-14)
85. OneKey 27 Unit Building, Omega Drive, Vernon (86adewpdb) - folder 85-onekey-27unit, job "OneKey Omega", gaps/85-onekey-omega.md. i-PRO video, 6 Mercury doors, Aiphone IXG + 27 apartment stations, 8 UniFi WAPs from Bluebeam markups, 27 Pages, check passes.

## Job 86 (added 2026-11-14)
86. Wyckoff Free Public Library (17tn9e9y5py) - folder 86-wycoff-library, job "Wyckoff Library", gaps/86-wycoff-library.md. 3 Verkada CD63-E on a street photo (elevation Sheet), 8 Pages, check passes.

## Job 87 (added 2026-11-14)
87. Morehead City PD, NC (17tn9e9q3u1) - folder 87-morehead-city-pd, job "Morehead City PD", gaps/87-morehead-city-pd.md. 26 Verkada reader upgrades, 2 AC62, plan-less, 13 Pages, check passes.

## Job 88 (added 2026-11-14)
88. Borough of Haledon ALPR (17tn9e9jn2a) - folder 88-haledon-alpr, job "Haledon ALPR", gaps/88-haledon-alpr.md. 12 Verkada CB63-TE at 6 intersections, 5 cellular gateways, one aerial Sheet per site, 14 Pages; check fails only on the "thru" range bug.

## Job 89 (added 2026-11-14)
89. Ringwood Public Schools, Peter Cooper School (17tn9e9kuvx) - folder 89-ringwood-cooper, job "Ringwood Cooper", gaps/89-ringwood-cooper.md. 3 Verkada AC12 doors (incl. the District's added Exit 3) and an existing intercom door, 14 Pages, check passes.

## Job 90 (added 2026-11-14)
90. Gaming Laboratories International, Lakewood (17tn9e9egz5) - folder 90-gaming-labs, job "Gaming Labs", gaps/90-gaming-labs.md. 2 buildings x 2 floors, 49 Verkada AD34 reader swaps on 4 AC62, existing hardware reused, 23 Pages, check passes.

## Job 91 (added 2026-11-14)
91. Precision Textiles (17tn9e9h7ne) - folder 91-precision-textiles, job "Precision Textiles", gaps/91-precision-textiles.md. One Verkada TD63 keypad intercom door with an iPad desk station, plan-less, 7 Pages, check passes. Rev 1 adds the back door (17tn9e9uycj).

## Job 92 (added 2026-11-14)
92. OCVTS MATES, Manahawkin (86ak65qfp) - folder 92-ocvts-mates, job "OCVTS MATES", gaps/92-ocvts-mates.md. Two reader doors added to an existing panel of unknown platform, two partial print Sheets, 9 Pages, check passes.

## Job 93 (added 2026-11-14)
93. SFA Property Management, East Windsor (17tn9e9vx9k) - folder 93-sfa-east-windsor, job "SFA East Windsor", gaps/93-sfa-east-windsor.md. One AD64 keypad door on an AC12 with an existing maglock, plan-less, 9 Pages, check passes.

## Job 94 (added 2026-11-14)
94. Our Lady of Good Counsel Parish (17tn9e9tnfa) - folder 94-good-counsel, job "Good Counsel Parish", gaps/94-good-counsel.md. Two TD53 intercom doors with HES 5000 strikes and an iPad desk station, plan-less, 6 Pages, check passes.

## Job 95 (added 2026-11-14)
95. Whippany Actuation (86akkh7e0) - folder 95-whippany-actuation, job "Whippany Actuation", gaps/95-whippany-actuation.md. One new Verkada pair door (strike in the inactive leaf, armored loop) on an AC43, five existing doors shown, 10 Pages, check passes.

## Job 96 (added 2026-11-14)
96. Ringwood Public Schools, Ryerson MS (17tn9e9e1rn) - folder none (task text only), job "Ringwood Ryerson", gaps/96-ringwood-ryerson.md. One new CVR exit door with QEL on an AC12, plan-less, 8 Pages, check passes.

## Job 97 (added 2026-11-14)
97. City of Linden PAL (17tn9e9vzap) - folder 97-linden-pal, job "Linden PAL", gaps/97-linden-pal.md. Three Mercury doors (foyer maglock pair, office strike, mechanical room maglock) on an MP1502 + MR52 joining existing MonitorCast, 12 Pages, check passes.

## Job 98 (added 2026-11-14)
98. Borough of Haledon Municipal Complex (17tn9e9qv4h) - folder 98-haledon-municipal, job "Haledon Municipal", gaps/98-haledon-municipal.md. 59 Verkada openings (61 AD34, 3 TD33) on 3 AC62 + 4 AC43 in four closets over three floors, raster plans with room names restored, 30 Pages, check passes.

## Job 99 (added 2026-11-14)
99. Ladacin Networks, Schroth School paging (86aker2z4) - folder 99-ladacin-paging, job "Schroth School Paging", gaps/99-ladacin-paging.md. Bogen Nyquist C4000, one NQ-A4120-G2, 47 2x2 at 25 V, 4 A6T, 2 horns on a scanned plan from a System Surveyor layout, 14 Pages, check passes.

## Job 100 (added 2026-11-14)
100. Jackson Township Construction Office (86ahy3m92) - folder 100-jackson-construction, job "Jackson Construction Office", gaps/100-jackson-construction.md. 3 CD43 + CF83-E, 2 TD53 intercom doors, 2 BR33 panic buttons on 2 WH52 and a BP52, on the scanned A-3 from two System Surveyor layouts, 13 Pages, check passes.

## Job 101 (added 2026-11-14)
101. Schweid & Sons (86aj81tk0) - folder 101-schweid, job "Schweid and Sons", gaps/101-schweid.md. Cabling and install of 5 owner-furnished cameras to two IT rooms, on a phone photo of a marked-up plan, 9 Pages, check passes.

## Job 102 (added 2026-11-14)
102. North Plainfield DPW camera replacement (86ahv6mpa) - folder 102-north-plainfield-dpw, job "North Plainfield DPW", gaps/102-north-plainfield-dpw.md. i-PRO 4K: 2 four-head multi-sensors, 5 bullets (2 unplaced), 1 dome on an aerial with headings from the layout, 9 Pages, check passes.

## Job 103 (added 2026-11-14)
103. Woodbury West End Memorial ES WilsonPro addon (86akgaxea) - folder 103-woodbury-wilsonpro, job "Woodbury West End", gaps/103-woodbury-wilsonpro.md. One WilsonPro 1300 in split mode (3 donors, 3 taps, 4 domes), plan-less from the calculator, 6 Pages, check fails on text height only (M01 wiring row too wide).

## Job 104 (added 2026-11-14)
104. Crosby HS athletics field sound (86akj62gf) - folder 104-crosby-field-sound, job "Crosby HS Field Sound", gaps/104-crosby-field-sound.md. Six JBL AWC speakers (4 AWC129 on two poles, 2 AWC159 on the press box) and a Crown/Shure/Symetrix rack on the design's aerial, 10 Pages, check passes.

## Job 105 (added 2026-11-14)
105. Clinton Township Public Schools wireless clocks (86aketfm7) - folder 105-clinton-twp-clocks, job "Clinton Twp Clocks", gaps/105-clinton-twp-clocks.md. 10 Sapling battery wireless clocks on an existing master, plan-less from the task text, 5 Pages, check passes.

## Job 106 (added 2026-11-14)
106. Northern Valley Regional HS District cellular coverage (86ak96k1x) - folder 106-northern-valley-cellular, job "Northern Valley Cellular", gaps/106-northern-valley-cellular.md. Three sites (Demarest HS, Old Tappan HS, BOE) from the Visio design: 8 WilsonPro amps, 79 indoor antennas, 24 donors, 16 Pages, check fails on text height only.

## Job 107 (added 2026-11-14)
107. New Hanover County Schools PA head end (86ajb1r5j) - folder 107-new-hanover-pa-headend, job "New Hanover PA Headend", gaps/107-new-hanover-pa-headend.md. Bogen Nyquist C4000 replacing a Multicom-2000 at Bradley Creek ES and Murrayville ES: head end in the existing rack, 2 NQ-A4120-G2 per school, 17 SPT15A horns, 9 wall baffles, 25 V existing zones, 13 Pages, check passes.

## Job 108 (added 2026-11-14)
108. Riverdale Public School District library board AV (17tn9e9grca) - folder 108-riverdale-board-av, job "Riverdale Library Board AV", gaps/108-riverdale-board-av.md. Plan-less from the task text (no attachments): WyreStorm MX-1007-HYB matrix, SW-620, Epiphan Pearl, Netgear AV switch, CAM-210 PTZ, 2 JBL pendants, wireless mics, 6 Pages, check fails on text height only.

## Job 109 (added 2026-11-14)
109. Linde Gas & Equipment Alpha NJ aerial fiber runs (17tn9e9eegu) - folder 109-linde-alpha-fiber, job "Linde Alpha Fiber", gaps/109-linde-alpha-fiber.md. Fiber-only job on a phone aerial screenshot: MDF plus ILO and NO buildings (spots guessed), two 6-strand backbones (Quote 1), 6 Pages, check passes; no BOM page for backbone-only work.

## Job 110 (added 2026-11-14)
110. Midland Park School District 32-zone alarm, Option 2 Verkada Basic Alarms (17tn9e9f0gg) - folder 110-midland-park-alarm, job "Midland Park Alarm", gaps/110-midland-park-alarm.md. Plan-less (no plan on the task): BP42, 6 BE32, BK22, 32 QM11-R on existing wiring, Basic license, 10 Pages, check passes; main parts match the calculator.

## Job 111 (added 2026-11-14)
111. Beaufort County Schools vape / air quality sensors, Verkada SV23 option (17tn9e9fvdt) - folder 111-beaufort-vape-sensors, job "Beaufort Vape Sensors", gaps/111-beaufort-vape-sensors.md. Six schools on six own-site plans from EDC's Verkada design PDF: 90 SV23, 23 IDFs with EDC PoE switches, 32 Pages, check passes; long-run warnings match EDC's six PoE extenders.

## Job 112 (added 2026-11-14)
112. Linwood Public Schools paging head end replacement, Seaview and Bell Haven (86aj7cxxn) - folder 112-linwood-paging, job "Linwood Paging", gaps/112-linwood-paging.md. Nyquist C4000 head end and 3 amps per school on existing 70 V wiring, from System Surveyor school maps and two Nyquist calculators: 11 Pages, check passes, every BOM part matches the calculators.

## Job 113 (added 2026-11-14)
113. Norwood Public School access control / lockdown redesign, Verkada (86ajzwhp7) - folder 113-norwood-ac, job "Norwood AC", gaps/113-norwood-ac.md. 14 existing doors rehomed to 5 new AC42s, 2 wired doors (ADA operator, rim strike), 8 NDEB and 3 AD-400 wireless doors on Verkada GWE/PIM hubs and 2 AC12s: 40 Devices, 17 Pages, check passes; every part matches the calculator except one battery.

## Job 114 (added 2026-11-14)
114. Kuhl Corporation LENS paging (86ajxahne) - folder 114-kuhl-paging, job "Kuhl Paging", gaps/114-kuhl-paging.md. PCMSYS3 head end plus 3 amp backboards and 22 speakers on a System Surveyor aerial: 27 Devices, 15 Pages, check passes; head end, amps, Algos, UPS and speakers match the calculator.

## Job 115 (added 2026-11-14)
115. South River High School wireless lock reconfiguration (86ajzw4dr) - folder 115-south-river-hs-locks, job "South River HS Locks", gaps/115-south-river-hs-locks.md. 59 existing Aperio locks re-paired to 20 existing AH30 hubs on 5 existing AC42s with new shielded 18/4 hub chains, from EDC's Visio (converted with LibreOffice) and door schedule: 84 Devices, 15 Pages, check passes; counts match; Plot's home-run L6 2,625 ft vs EDC's 2,000 ft chain.

## Job 116 (added 2026-11-14)
116. South River Schools trailer intercom and door (86ajay4y3) - folder 116-south-river-trailer, job "South River Trailer", gaps/116-south-river-trailer.md. Plan-less: TD53 at the exterior door on its own supply, existing reader moved to an interior door with a new HES 1500C on the existing AC12: 9 Pages, check passes; parts match the calc but a contact and the reel size.

## Job 117 (added 2026-11-14)
117. Mantua Township Schools, Sewell School WilsonPro budgetary 2-zone design (86ajz7ztr) - folder 117-mantua-wilsonpro, job "Mantua Sewell School", gaps/117-mantua-wilsonpro.md. One 1300 in a guessed head-end room, 2-way splitter, a dome in each red-circled problem area on the owner's school map: 8 Pages; check fails on M01 text height only. No calculator on the task.

## Job 118 (added 2026-11-14)
118. Woodland Park Library access control (86ajxah8a) - folder 118-woodland-park-library, job "Woodland Park Library", gaps/118-woodland-park-library.md. Main entrance AD34 on an existing Norton operator, 3 Schlage wireless doors (993S + 9827, 993R + K-103, NDEB) on Verkada PIM / GWE hubs, 2 AC12 above the lobby: 14 Pages, check passes; every calculator part matches.

## Job 119 (added 2026-11-14)
119. GFP The Haven at Davidson Verkada cameras (86ajvqp5y) - folder 119-gfp-haven-davidson, job "Haven at Davidson", gaps/119-gfp-haven-davidson.md. 8 exterior cameras (CB63-TE, 3 CH63-E, 3 CD53-E, CY63-E) on 4 IDFs over the site aerial: 12 Pages, check passes; every calculator part matches after gear and Typical fixes.

## Job 120 (added 2026-11-14)
120. Sea Girt Public Library camera expansion (86ajvqd01) - folder 120-sea-girt-library, job "Sea Girt Library", gaps/120-sea-girt-library.md. System Surveyor layout: 14 new Verkada cameras plus 10 existing relocated onto the new building, MDF by others: 13 Pages, check passes; cameras, licenses and injector match; relocated cameras' mounts not bought.

## Job 121 (added 2026-11-14)
121. Fuel One Edison gas station cameras (86ajv70pk) - folder 121-fuel-one, job "Fuel One Edison", gaps/121-fuel-one.md. System Surveyor aerial layout: 3 CH63-E on the canopy, 2 CB52-TE, CY63-E, 5 CM42; head end guessed in the store: 11 Pages, check passes; cameras, mounts and licenses match; injectors short (3 vs 6).

## Job 122 (added 2026-11-14)
122. First New Jersey Realty Warren cameras, multi-lens option (86ajqtyp2) - folder 122-first-nj-realty, job "First NJ Realty Warren", gaps/122-first-nj-realty.md. SS aerial import: 5 CH53-E (4 corner, 1 wall arm), 3 CD63-E, 3 Netgear PoE++ switches: 9 Pages, check passes; every calc part matches; Plot adds 5 injectors EDC does not buy. Dome option not built.

## Job 123 (added 2026-11-14)
123. Dual Insurance Suite 2915 NYC (86ajnb5aw) - folder 123-dual-insurance, job "Dual Insurance NYC", gaps/123-dual-insurance.md. Plan-less from task text: front glass pair with Verkada intercom + M420 maglock + REX + FA release, server room reader/strike (optional), AC12/camera/SV21 by Nitor: 10 Pages, check passes; estimate hardware matches with bom adds.

## Job 124 (added 2026-11-14)
124. SCA Advanced Surgery Center of Clifton (86ajmd972) - folder 124-clifton-surgery, job "Clifton Surgery Center", gaps/124-clifton-surgery.md. Plan-less from SOW: 12 doors (AD34 + existing strikes) on 3 existing AC42, BP52 alarm with BK22, WH52 + BR33, all Verkada by owner order: 12 Pages, check passes; EDC buys only composite cable and conduit.

## Job 125 (added 2026-11-14)
125. Lodi Housing Authority VSS upgrade, 4 locations (86ajdw5uy) - folder 125-lodi-housing, job "Lodi Housing Authority", gaps/125-lodi-housing.md. 18 Verkada replacements over reused Ethernet / coax / PACE on 3 own-site plan Sheets: 15 Pages, check passes; every calculator part matches (converters by bom add).

## Job 126 (added 2026-11-14)
126. Demarest School District bus cameras (86aj22k5w) - folder 126-demarest-buses, job "Demarest School Buses", gaps/126-demarest-buses.md. Two small buses, 4 CM41-E each on a Gridless vehicle kit: 9 Pages, check passes; cameras, licenses and kits match.

## Job 127 (added 2026-11-14)
127. New Hanover County Schools LENS, Bradley Creek ES + Murrayville ES (86ajb1wqf) - folder 127-new-hanover-lens, job "New Hanover LENS", gaps/127-new-hanover-lens.md. Two own-site schools, LENS headend + strobes + buttons + PA tie: 16 Pages, check passes; calc matches except strobes/buttons (design wins).

## Job 128 (added 2026-11-14)
128. Bethlehem Township Schools, Ethel Hoppock MS + Conley School (86ajf5duc) - folder 128-bethlehem, job "Bethlehem Township Schools", gaps/128-bethlehem-schools.md. Plan-less from the scope email: 12 Brivo doors (6 new, 6 existing moved off Vanderbilt), 2 Aiphone JP intercoms: 16 Pages, check passes; no calculator.

## Job 129 (added 2026-11-14)
129. Hardyston Township PD + Town Hall (86aj9ma3z) - folder 129-hardyston, job "Hardyston Township", gaps/129-hardyston.md. Plan-less budgetary: 29 Verkada cameras on reused coax (Phybridge), 39 AD34 on 27 doors (12 DR), 3 TD53, 3 AC62 + AC42: 25 Pages, check passes; calc matches except door licenses (39 vs 25) and AL600 batteries.

## Job 130 (added 2026-11-14)
130. Hillside Township Recreation Building (86ahv3uz0) - folder 130-hillside, job "Hillside Recreation Building", gaps/130-hillside-rec.md. 17 Verkada cameras + TD53 on reused CAT6, LAP-120 to 3 pole nodes with NetWay enclosures: 19 Pages, check passes; every calc part matches (calc short 2 camera licenses). Finished on lead build 3f8ff280.

## Job 131 (added 2026-11-14)
131. Lavallette Elementary School (86aj0cgzp) - folder 131-lavallette, job "Lavallette Elementary School", gaps/131-lavallette.md. Verkada AC (7 AD34 + 2 TD53 doors, 3 AC42) + LENS 2 (10 strobes, 2 LD) + Nyquist paging (13 speakers) on 2 floor Sheets: 24 Pages, check passes; AC, LENS and Nyquist calc lines match (bom adds for integrations/licenses).

## Job 132 (added 2026-11-14)
132. Elmwood Park schools paging add-ons and phone drops, Gilbert / Gantner / 16th Ave (86ahzxmhb) - folder 132-elmwood-park, job "Elmwood Park Schools", gaps/132-elmwood-park.md. Four System Surveyor layouts imported: 40 drop-in speakers on the existing Nyquist / LENS, 2 exterior strobes, 22 phone drops: 19 Pages, check passes; speakers and strobes match the three calculators.

## Job 133 (added 2026-11-15)
133. OneKey Gateway Commons, Highland NY (86ahz5zzb) - folder 133-onekey-highland, job "OneKey Highland", gaps/133-onekey-highland.md. Site plan of 4 mixed-use buildings + clubhouse from the SOW and three calculators: 29 i-PRO cameras, 6 doors on MP1502 + 2 MR52 subpanels, IXG entrance + 58 tenant stations, IX-DV package room, 8 APs: 31 Pages, check passes; every calc device matches; 3 Trove enclosures vs the calc's 1.

## Job 134 (added 2026-11-15)
134. Laundry Capital Woodside laundromat cameras (86ah8vgk7) - folder 134-laundry-capital, job "Laundry Capital Woodside", gaps/134-laundry-capital.md. Polycam floor plan, no calc: 2 Verkada fisheyes + 6 domes designed from scratch: 9 Pages, check passes. (Morristown HS mics 86ahjqyxd skipped: no files.)

## Job 135 (added 2026-11-15)
135. Collier NYC (86ah0daf7) - folder 135-collier, job "Collier NYC", gaps/135-collier.md. EDC Visio design (cellar, 1, 2, roof) + Verkada calc: 35 cameras, 25 reusing coax via EC-Link, CLEER coax switch in a cellar MDF: 18 Pages, check passes; calc matches except one roof CD53-E the design page never tagged.

## Job 136 (added 2026-11-15)
136. Berje Carteret warehouse access control (86ah02r5m) - folder 136-berje, job "Berje Carteret", gaps/136-berje.md. EDC one-page Verkada design + calc: 5 doors (gate long-range reader reused, AL54 + WH32, TD53 main entrance, 2 AD34 doors) on 4 at-door AC12s, 4 TD53/TD63 intercoms at two gates and the entrance: 20 Pages, check passes; every calc device and license matches.

## Job 137 (added 2026-11-15)
137. Guardian Moonachie access control and cameras (86agyrnc2) - folder 137-guardian, job "Guardian", gaps/137-guardian.md. Customer markups only (budgetary, no EDC design or calc): 11 Verkada cameras, 11 doors + 4 exit readers on 4 AC42 (7 strike doors, 2 yard gates, 3 maglocks): 21 Pages, check passes.

## Job 138 (added 2026-11-15)
138. Our Lady Star of the Sea, Atlantic City (86age9xej) - folder 138-olss, job "Our Lady Star of the Sea", gaps/138-olss.md. EDC one-page Verkada design + SOW + calc O1: 26 cameras over three floors and a gym, 7 AD34 doors (5 reusing wiring), 4 TD53 doors with IOX relays, 3 DPI-only points, 2 AC42: 27 Pages, check passes; calc matches but CD53-E 5/6, AD34 7/6, HES 5000 4/3, door licenses 10/7.

## Job 139 (added 2026-11-15)
139. Berkeley Heights, Governor Livingston HS PA (86agde0xf) - folder 139-berkeley-paging, job "Berkeley Heights HS PA", gaps/139-berkeley-paging.md. District maps only (no design, no calc): Bogen E7000 from scratch, 80 classroom stations on 4 NQ-E7030 bridges (25 V, U5), 8 70 V zones on the head end + 3 NQ-A4060-G2 (halls, gyms, cafeteria, auditorium/media): 166 Devices, 23 Pages, check passes.

## Job 140 (added 2026-11-15)
140. Frankford Township School, Branchville (86agdcu3v) - folder 140-frankford, job "Frankford", gaps/140-frankford.md. District map + grant email only (no design, no calc): Verkada 44 cameras, 16 doors (2 TD53 entrances, 9 QEL exteriors, 5 interior) on 5 AC42 in 3 closets, LENS IP with buttons, button boxes and strobes: 28 Pages, check passes.

## Job 141 (added 2026-11-15)
141. Bedminster Township School cameras (86ag4f671) - folder 141-bedminster, job "Bedminster", gaps/141-bedminster.md. Three scanned floor plans with hand X marks (no design, no calc): 14 i-PRO indoor domes on the existing Video Insight server, 2 pole multisensors on PTP radio links: 17 Pages, check passes. Galloway (86aga0qg5) skipped: service takeover, no new scope.

## Job 142 (added 2026-11-15)
142. Newmark School target hardening, Scotch Plains (86afy8kmv) - folder 142-newmark, job "Newmark", gaps/142-newmark.md. RFP + architect plans (no design, no calc): Verkada 45 cameras, 12 doors on 4 AC42, Nyquist IP paging 73 speakers in 4 zones, three closets: 35 Pages, check passes.

## Job 143 (added 2026-11-15)
143. Daybright Financial offices (86afpp99r) - folder 143-daybright, job "Daybright", gaps/143-daybright.md. Customer marked-up plans of two offices (no design, no calc): 2 Verkada TD53 maglock entry doors with auto operators, 1 AL54 wireless lock on a WH32: 14 Pages, check passes.

## Job 144 (added 2026-11-15)
144. YA Group office (86afbt1dv) - folder 144-ya-group, job "YA Group", gaps/144-ya-group.md. One plan picture (no design, no calc): 2 Verkada doors on an AC42, 3 CD53: 12 Pages, check passes. Phillipsburg DPW (86afphwkb) skipped: no attachments.

## Job 145 (added 2026-11-15)
145. Rumson-Fair Haven Regional HS paging upgrade (86af1gzqf) - folder 145-rumson, job "Rumson Paging", gaps/145-rumson.md. Nyquist head end + six amps on 13 existing 70 V zones, four CRG floor maps, 14 Pages, check passes.

## Job 146 (added 2026-11-15)
146. Rocket Sports Group, Bridgewater Arena (86af1ep0g) - folder 146-rocket, job "Rocket Sports", gaps/146-rocket.md. 21 Verkada cameras, UniFi MDF/IDF, 6 WAPs, 11 drops on the arena plan + aerial, 18 Pages, check passes.

## Job 147 (added 2026-11-15)
147. Union Catholic High School access control (86aevuq0b) - folder 147-union-catholic, job "Union Catholic", gaps/147-union-catholic.md. 14 AD34 doors on 4 AC42 + 2 TD53 lobby doors, lock electrification by others, 16 Pages, check passes.

## Job 148 (added 2026-11-15)
148. Somers Point School District, Jordan Road + Dawes Avenue (86aeurgv7) - folder 148-somers-point, job "Somers Point", gaps/148-somers-point.md. 124 Schlage LEBMB wireless locks on 53 Verkada GWE hubs, 33 wired doors, 14 AC12 + 9 AC42, 33 Pages, check passes.

## Job 149 (added 2026-11-15)
149. Minalex Corp (86aek9182) - folder 149-minalex, job "Minalex", gaps/149-minalex.md. 8 Verkada cameras (5 CH63-E corners, 2 CD53-E, 1 CD43) off a hand-marked walkthrough sketch, 11 Pages, check passes.

## Job 150 (added 2026-11-15)
150. Greenwich Township Schools, Gibbstown (86adg009p) - folder 150-greenwich-schools, job "Greenwich Twp Schools", gaps/150-greenwich-schools.md. Verkada forklift at two schools: 140 cameras swapped one for one on existing Cat5e (Replace status, cable A1X), 1 new LPR, 29 Pages, check passes.

## Job 151 (added 2026-11-15)
151. Perth Amboy Housing Authority (86adtjcv9) - folder 151-perth-amboy-housing, job "Perth Amboy Housing", gaps/151-perth-amboy-housing.md. Three sites off the owner's hand-marked map prints: 13 new CD43-E, 28 existing cameras and 6 antennas drawn existing, 15 Pages, check passes.

## Job 152 (added 2026-11-15)
152. Stepping Stone (86aebhyqu) - folder 152-stepping-stone, job "Stepping Stone", gaps/152-stepping-stone.md. Scanned 4-story plans with hand camera arrows: 34 of the 46 noted cameras placed (29 CM42, 5 CD43-E), basement MDF, 16 Pages, check passes.

## Job 153 (added 2026-11-15)
153. Spectrum 360 Lower School (86ag6yyx9) - folder 153-spectrum-360, job "Spectrum 360", gaps/153-spectrum-360.md. IT director's Verkada markup on the architect's plan, read from the vector fills: 95 cameras + 5 TD53, three guessed closets, 22 Pages, check passes.

## Job 154 (added 2026-11-15)
154. Escher SRO (86aebheyx) - folder 154-escher-sro, job "Escher SRO", gaps/154-escher-sro.md. Camera task, but the only file is a third party's Wi-Fi survey: 29 Aruba AP-505 on 3 floors rebuilt from it, 14 Pages, check passes.

## Job 155 (added 2026-11-15)
155. Lebanon Library (86agem8bx) - folder 155-lebanon-library, job "Lebanon Library", gaps/155-lebanon-library.md. 4 Verkada cameras off System Surveyor sketches (NTS) and the calc, 10 Pages, check passes.

## Job 156 (added 2026-11-15)
156. Denville Schools (86agjkxmf) - folder 156-denville-schools, job "Denville Schools", gaps/156-denville-schools.md. Card readers on 4 existing exterior pair doors in 2 schools from district photos only (plan-less, A28 QEL doors), 13 Pages, check passes.

## Job 157 (added 2026-11-15)
157. Center Square (86ag3mvmu) - folder 157-center-square, job "Center Square", gaps/157-center-square.md. NY office suite: 1 TD53 intercom door + 3 reader doors read off the owner's colour-legend furniture plan, 12 Pages, check passes.

## Job 158 (added 2026-11-15)
158. Byram Lakes ES (86ad5zzfn) - folder 158-byram-lakes, job "Byram Lakes", gaps/158-byram-lakes.md. EDC's Verkada alarm layout: 27 BR11 motions, a BP52 and a TD53 entrance, read off icons baked into a raster plan, 13 Pages, check passes.

## Job 159 (added 2026-11-15)
159. Randolph Schools (86acyubdz) - folder 159-randolph, job "Randolph Schools", gaps/159-randolph.md. 93 i-PRO cameras at Shongum and Fernbrook read off EDC's raster System Surveyor layouts (counts match the SS BOMs), 22 Pages, check passes.

## Job 160 (added 2026-11-15)
160. Brandywine Princeton (86acvz2f8) - folder 160-brandywine, job "Brandywine Princeton", gaps/160-brandywine.md. 38 Eagle Eye interior cameras on 3 floors + a second building, from EDC's SS layout on marketing plans and the calc, 15 Pages, check passes.

## Job 161 (added 2026-11-15)
161. Pinelands Schools (86ackd99q) - folder 161-pinelands, job "Pinelands Schools", gaps/161-pinelands.md. Verkada takeover of 42 existing Trove doors + 5 TD33 at the HS and JHS from EDC's vector design (AC tags read as text), 31 Pages, check passes.

## Job 162 (added 2026-11-15)
162. Nyack Schools (86acdkd0p) - folder 162-nyack, job "Nyack Schools", gaps/162-nyack.md. Isonas to Verkada at 6 sites: 47 doors (31 AD34, 10 AD64, 6 TD63), 41 AC12 at the doors, from EDC's vector design, 36 Pages, check passes.

## Job 163 (added 2026-11-15)
163. Great Meadows Schools LENS (86acd8tda) - folder 163-great-meadows, job "Great Meadows LENS", gaps/163-great-meadows.md. LENS IP at 3 schools from EDC's raster System Surveyor layout: 58 RECT37 strobes, 3 head ends, 3 PoE lockdown buttons, 3 button boxes, 5 plan Sheets, 21 Pages, check passes.

## Job 164 (added 2026-11-15)
164. Community Charter School of Paterson (86acc34h6) - folder 164-paterson, job "Paterson Charter", gaps/164-paterson.md. Verkada at 75 Spruce St from EDC's one-page design: 26 cameras (19 CM42, 4 CY63-E, 2 CH63-E, 1 CF83-E), TD53 + 2 TD33 with DPI contacts, iPad base, IDF on floor 3; 16 Pages, check passes.

## Job 165 (added 2026-11-15)
165. Arbor Terrace Middletown (86ac7y9ju) - folder 165-arbor-terrace, job "Arbor Terrace", gaps/165-arbor-terrace.md. Eagle Eye: 6 DF04 fisheyes + 1 DX01 bullet new, 9 existing domes kept, 1 multi-sensor relocated, on marketing plans from EDC's raster SS layout; 11 Pages, check passes.

## Job 166 (added 2026-11-15)
166. Red Bank Marine Park Phase 2 for Monarch Excavation (86ac3dbxw) - folder 166-monarch-marine-park, job "Red Bank Marine Park", gaps/166-monarch-marine-park.md. Verkada park cameras on light poles: 4 CH52-E + 5 CD63-E, pavilion electrical room, cabling by the electrician; site plan scaled off the civil graphic scale; 11 Pages, check passes.

## Job 167 (added 2026-11-15)
167. Hillsdale Meadowbrook ES access control add-on (86abv0p3a) - folder 167-meadowbrook, job "Meadowbrook ES", gaps/167-meadowbrook.md. Verkada: 6 pair doors (AD34) on a new AC42 and two AC12s, 4 monitor-only DPIs, existing door and intercom kept, from EDC's one-page design; 15 Pages, check passes.

## Job 168 (added 2026-11-15)
168. OCVTS Jackson campus access control add-on (86abfc0qq) - folder 168-ocvts-jackson, job "OCVTS Jackson", gaps/168-ocvts-jackson.md. Mercury Trove: 7 doors over EDC's phase 1 and 2, LP1502 + MR52 in the IDF with an MR52 sub-panel for door 5, an LP1502 in the upper IDF; NTS plan; 15 Pages, check passes.

## Job 169 (added 2026-11-15, finished 2026-11-17)
169. Black Horse Pike / Timber Creek Regional HS off-air cellular repeater (86ab4kr7z) - folder 169-black-horse-pike, job "Black Horse Pike Timber Creek", gaps/169-black-horse-pike.md. EDC's WilsonPro design page (Rev A): 3 WilsonPro 4330 + 1 1300 head ends with 2 donors each, 27 domes, 10 low-profile domes, 4 wall panels, 28 -7 dB taps on two floor Sheets plus a roof aerial; Typicals rebuilt by the chain library M7 -> 103 -> 106 -> 169; 16 Pages, 45 Devices; check fails on "No voltage" on the tap antennas only.

## Job 170 (added 2026-11-17, KAL-699)
170. Mount Holly schools, Trove to Verkada access control at Brainerd, Folwell and Holbein (86adbfff3) - folder 170-mt-holly, job "Mt Holly Schools", gaps/170-mt-holly.md. EDC's 3-page design (one school a page) and three labor calcs: one building per school with tags restarting per building, 46 takeover AD34 doors (35 rim strike, 9 exit device on its own supply, 2 maglock; 3 garage doors on Sure-Fi links), 3 AC62 + 6 AC42 in 6 existing Trove closets; BOM matches the calcs after hand fixes; 29 Pages, check fails on one false "no length" item (gap 3).

## Job 171 (added 2026-11-17, KAL-710)
171. Hoboken Jackson St Pre-K, a new building priced two ways (86achdvt1) - folder 171-hoboken-jackson, job folder "Hoboken Jackson St" with "Jackson Street Pre-K School Option A.plt" (Verkada AL54 on WH32) and "Option B.plt" (Schlage LEBMS on Verkada GWE), gaps/171-hoboken-jackson.md. Architect's vector CD set (doors placed from the A10.11 door schedule; no source marks them), EDC's raster System Surveyor camera markup fitted to the plans, two AC calcs and a camera calc: 8 AD34 reader doors, 21 wireless locks, 2 AC42 + 2 AC12 in the District's MDF 132, 6 CD53 / CD53-E; 18 and 17 Pages, check passes on both, BOM matches the calcs.

## Job 172 (added 2026-11-17, KAL-725)
172. Trenton McKnight ES, Wi-Fi structured cabling only (17tn9ea1ht5) - folder 172-trenton-wap-cabling, job "Trenton McKnight", gaps/172-trenton-wap-cabling.md. A new kind: EDC buys no device; TPS supplies the access points and switching, EDC pulls Cat 6A to each AP (a jack in a surface box), an OS2 fiber backbone MDF to two IDFs, and new patch panels in TPS's racks. EDC's 2-page Visio design with no scale, a scope and a calc: 58 WAPs imported from EDC's ring stencil (gap 1 FIXED), library typical W5 (gap 2 FIXED), 3 closets, 3 patch panels, 3 fiber enclosures; 14 Pages, check passes, BOM matches the calc but for cable feet (guessed scale) and EDC's own slips.

## Job 173 (added 2026-11-17, KAL-742)
173. City of Linden Municipal Garage, exterior gate add-on (86agrbzw3) - folder 173-linden-gate, job "City of Linden/Municipal Garage Gate", gaps/173-linden-gate.md. A new kind: gate control. A pedestrian gate electrified by the fencing contractor, put on the existing i-PRO MonitorCast system: Schlage MT11 and GRI 4460A at the gate (new library A38), composite cable to a new Trove1 with one MR52 on the old Trove's RS-485 (a subpanel on an Existing controller, with its own G1 run). EDC's one-page aerial design (REV A, 4-30-2026) and labor calc, NTS, 9 Pages, check passes.

## Job 174 (added 2026-11-17, KAL-778)
174. Northern Valley Regional HS at Demarest, public safety ERCES (17tn9e9jn1p) - folder 174-nv-erces, job "Northern Valley Demarest ERCES", gaps/174-nv-erces.md. A new kind: an emergency responder radio system for the fire code (NFPA 1221, IFC 510). One Wilson Public Safety BDA 770001 with a 24-hour battery kit and a remote annunciator in the 2nd-floor JC, a roof donor, and a passive coax DAS of 29 omni antennas, 5 two-way splitters and 23 taps (Wilson's RoMBoM, Oct 26; EDC's calc with Gabe's Nov 10 BOM; no EDC drawing). Splitter Devices now branch the trunk (gap 4 FIXED); 14 Pages; job check fails only on Wilson's blurry slide plans.

## Job 175 (added 2026-11-17, KAL-790)
175. Dover Public Schools, new Sixth Grade Annex, wireless clocks (86afyha2q) - folder 175-dover-clocks, job "Dover 6th Grade Annex Clocks", gaps/175-dover-clocks.md. A new kind: a whole new clock system with its master (job 105 hung clocks on an existing master, plan-less). EDC's preliminary System Surveyor layout (3/9/2026) over the architect's A-004: 32 Sapling SAL 16 in wireless clocks and a Sapling SMA 3000 Bell/Clock controller in the IT Area of the Mechanical Room, icons read off the raster by job 163's script. A multipurpose room clock with no guard is now a note (gap 1 FIXED); a school-system note no longer fails job check (gap 2 FIXED). 8 Pages, check passes, BOM matches EDC's legend.
