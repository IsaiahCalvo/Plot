# Licences by maker, and backbones to a new closet

Read 2026-11-16. Each rule below names the maker's own document or the EDC job that shows it. A rule with neither is marked **no evidence**.

## Part 1. Licences by maker

### Verkada

Source: Verkada, [Manage your licenses](https://help.verkada.com/command/licensing/manage-your-licenses) (the license list), and [Configure a video intercom as a 1-door AC](https://help.verkada.com/intercom/configuration/configure-a-video-intercom-as-a-1-door-ac).

| What | Verkada's words | Plot before | Plot now | EDC jobs |
| --- | --- | --- | --- | --- |
| Camera | "One camera license per Verkada camera"; MLT2 per two-camera, MLT4 per four-camera multisensor; one per non-Verkada channel on a Command Connector | Bought | Same | Davion calc (27 / 18 / 4), Hopatcong PD (CC500, 27) |
| Door | "One door license per door on:" AC62, AC42, AC41, AC12 | Bought | Same | Davion 11, Avon 26, Norwood 27, Union Catholic 14 |
| Intercom | "One Intercom license per intercom device" | Bought | Same | St Leo's 4, Somerset 1, OLSS 4, Hardyston 3 |
| Intercom as its own 1-door controller | "You do not need a separate door license when configuring the intercom as a 1-door controller. It is included with the intercom license." | No door licence | Same | St Leo's (9 door + 4 intercom), Davion (11 + 1), Somerset (3 + 1), Union Catholic, OLSS, Hardyston (each buys an IOX relay per TD53, so the intercom drives its own lock) |
| Intercom door pinned to a panel port | Its lock is on the AC panel, so it is a "door on" that controller | No door licence (Haledon gap 3) | **Changed: one door licence, plus the intercom licence** | Haledon's schedule lists D-1-02's TD33 on ACP-1-03 port 2 as a managed opening. Its calc's licence count is not in the repo, so this rests on Verkada's words alone. |
| Intercom on a door that has its own reader | The reader's door is on the panel | Door licence through the reader | Same | Kent Place: 27 doors buy 27 LIC-AC, 8 intercoms on top buy 8 LIC-TD |
| Desk station (iPad) | "One Desk Station license per iPad running the Verkada Desk Station app" | Bought for a DS Block with no Typical | Also for a DS Block with a Typical of its own | Hillsdale 2, St Leo's 4, Davion 1, OLSS 2, Hardyston 1, Lavallette 1 |
| Viewing station | "One viewing station license per viewing station" | Bought | Same | Hardyston (LIC-VX per VX52), OLSS 2 |
| Alarm site | "One alarm license per location (physical address)" | One a building | Same | Cape May PD (2 panels, 1 licence) |
| BZ11 horn speaker | Alarms: "one license per device for ... BZ11 Horn speaker" | **Never bought** | **LIC-BZ-3Y-CAP, one each** | Trenton Cadwalader (job 68), Bunge (6 BZ11) |
| Cellular backup | "one license per device for ... Cellular backup module" | Bought (LIC-BX-CEL) | Same | Davion |
| AX11 IO controller | "One access IO controller license per controller" | **Never bought** (AX11 is typed under Other Items) | **LIC-AX-3Y-CAP, one per typed AX11** | St John's Tenafly (guessed LIC-AX-5Y by hand), Adelphi (4 AX11) |
| Environmental sensor | "One sensor license per environmental sensor" | Bought | Same | Beaufort (job 111) |
| Cellular gateway (GC31-E) | "One cellular gateway license per cellular gateway" | **Never bought** | **LIC-GC-3Y-CAP, one each** | West Milford park (EDC typed LIC-GC-5Y-CAP x2) |
| Wi-Fi gateway, data plan, cloud backup, Workplace, network speakers | Per device, some optional | Not bought | Not bought: no job used them. The data plan is optional ("One data plan license per connected camera or intercom") | none |

Terms: "Command licenses are available in 1, 3, 5, and 10-year terms", and an org's licenses "co-term" to one end date, "the weighted average of all the individual licenses" (Manage your licenses). Each kind has its own SKU at each term (LIC-TD-1Y, -3Y, -5Y, -10Y on Verkada's price list), so one order can mix terms: Paterson (job 164 gap 3) buys LIC-TD-5Y-CAP beside 3-year cameras, Precision Textiles (job 91 gap 6) 3-year doors on a 5-year job. **New:** the job carries an intercom term (LIC-TD and the desk station's LIC-TX) and a door term (LIC-AC), each following the job's term until set (`schedule licenses <job> --intercom 5 --door 3`). Good Counsel (job 94) bought LIC-TX at the intercom's term, so the desk station follows the intercom.

Verkada SKUs: [LIC-AX-3Y](https://www.bhphotovideo.com/c/product/1844880-REG/verkada_lic_ax_3y_3_year_io_controller_license.html), [LIC-BZ-3Y-CAP](https://www.connection.com/product/verkada-3-year-horn-speaker-license-capacity-increase/lic-bz-3y-cap/42101008), [LIC-TX-3Y](https://sourcesecurity.com/verkada-lic-tx-3y-access-control-software-technical-details.html), LIC-GC-5Y-CAP as EDC typed it on West Milford.

### i-PRO MonitorCast (IPMC-UL)

- i-PRO: "Door licenses are bundled when Mercury controllers are purchased from i-PRO" and "No re-occurring fees" ([MonitorCast Access sheet](https://i-pro.com/products_and_solutions/en/media/documentation_file/monitorcast-access-control)). The MC-LP1502 listing says "Software door license provided with bundle purchase" ([avendor](https://www.avendor.com/products/controller-mc-lp1502-is-based-on-mercurys-lp1502-hardware)).
- IPMC-UL is "Monitor Cast License Per Door Fee" ([dealer listing](https://www.ipsecuritydepot.com/Panasonic-IPMC-UL-AD/)).
- How many each board brings: EDC's own calcs (Manchester: 17 doors on one MP1502 buy 15; South Amboy lists each board's count). i-PRO publishes no per-board count in what I could read, so the board numbers rest on EDC's calcs.
- Rule kept: one IPMC-UL per door past what the boards include, counted a building at a time. **New: the line says why**, for example "Monitor Cast License per Door, VI/Monitor Cast: 17 doors less 2 the boards include".

### i-PRO Video Insight (IPSVC-UL)

- **Changed 2026-11-17:** a third-party camera on a Video Insight server buys one IPSVC-UL; an i-PRO or ADVIDIA camera buys none. i-PRO: "With VideoInsight VMS, there are no camera license fees when using i-PRO and Advidia cameras" ([VMS Solution](https://i-pro.com/products_and_solutions/us-en/surveillance/products/video-management-software/vms-solution)). It was every non-Verkada camera (Bedminster gap 4, whose 16 were i-PRO).
- The NVR-RL-2 datasheet says "VI Server Activation Included" and names no camera licences ([datasheet](https://assets.i-pro.com/m/5fdfb357c70c7015/original/NVR-RL-2-176TB-240TB.pdf)). Settled: new server or old, the camera's maker decides, as above (rule-evidence-audit.md).

### ButterflyMX

- ButterflyMX bills software a property a year, priced by units or employees ([butterflymx.com/cost](https://butterflymx.com/cost)). No dealer SKU is published.
- EDC's River Edge calc buys one "Commercial Intercom Software, 9-15 suites, 1 year" for its one panel (job 2 gap 20).
- **New rule:** one ButterflyMX software line per building with a ButterflyMX intercom EDC buys. A typed ButterflyMX software line stands.

### Aiphone (IX, IXG, JP)

- Door and master stations take no licence. The IXG mobile app licence comes with the IXGW-GW gateway, sized by tenants: "Lifetime license for the following number of tenants" ([IXGW-GW datasheet](https://www.ipphone-warehouse.com/content/pdf/aiphone/Aiphone-IXGW-GW-Datasheet.pdf)). IXG-APP is a "lifetime per-tenant license" ([listing](https://www.ipsecuritydepot.com/aiphone-ixg-app-lifetime-license-per-tenant/ixg-app/)).
- No rule: the app is optional, and neither IXG job (OneKey Highland, OneKey Mt Vernon) bought the app gateway.

### Eagle Eye

- Eagle Eye: "All subscriptions are priced per camera." PR1 is "Camera with preview stream cloud recording only"; D30 keeps 30 days. The last number of the SKU is the billing term in months: 1, 12, 36 or 60 ("HD1-D30-12: A 1MP camera with 30 days of retention billed every 12 months") ([AN045, Cloud VMS Subscriptions Explained](https://een.com/wp-content/uploads/2024/10/EE-AN045-Eagle-Eye-Cloud-VMS-Subscriptions-Explained.pdf)).
- Rule kept: one PR1 licence per camera EDC buys, plus each existing camera moved onto the CMVR (Brandywine gap 1, Arbor Terrace gap 4).
- **Fixed:** a 10-year job used to print EN-PR1-D30-120, a SKU Eagle Eye does not sell. It now buys the 60-month line and says "5 Years, Eagle Eye's longest term". A 1-year job buys EN-PR1-D30-12.
- The bridge or CMVR is "required for most installations"; AN045 names no subscription for it.

### Hanwha, Axis, Avigilon, Brivo

- Hanwha: the jobs record to Hanwha XRN NVRs (Lake Parsippany FD) or to Video Insight (OneKey Mt Vernon). No WAVE job is in the rebuilds, so Plot buys no Hanwha licence. On Video Insight the IPSVC-UL rule covers them.
- Axis: no Axis VMS job. Axis appears only as the generic camera Block's maker (Brandywine gap 2, fixed). No licence.
- Avigilon: Gaming Labs replaces Avigilon readers with Verkada, so the Verkada door licences cover it.
- Brivo: kept, one door subscription per reader door (Bethlehem Township gap 2). Brivo sells by quote.

## Part 2. Backbones to a new closet

Tallied from every job in `clickup-rebuilds/gaps/` that has two or more closets. "Wall" is whether the closet was already there (existing) or new plywood EDC builds.

| Job | Closets | What EDC's design did | Fiber or CAT6 | Same building |
| --- | --- | --- | --- | --- |
| 01 Davion | IDF, IDF 2, IDF 3 (new) | New, EDC buys it | CAT6, then N1 past 300 ft | Same |
| 03 Varisco | 3 existing | Existing, the owner's (gap 6: wanted it drawn as theirs) | n/a | Different buildings |
| 08 Kent Place | MDF, IDF 1, 2, IDF FH (new) | New | N1 (304 ft) | Same |
| 12 Hillsdale | 3 existing IDFs | Existing (gap 14) | A1 marked existing | Same |
| 13 Englewood Parks | 6 sites | None (separate sites) | n/a | Different |
| 16 St Leo's | 3 existing | Existing fiber (gap 3) | N1 marked existing | Different |
| 17 Mountainside | 2 schools | None (gap 9) | n/a | Different |
| 18 Calvary | MDF existing, IDF 1 new | New | CAT6 (A1) | Same |
| 19 Watchung | MDF + 10 existing IDFs | Existing (6 owner backbones) | n/a | Same |
| 20 South Amboy | 2 schools | None (gap 17) | n/a | Different |
| 22 YMCA Camp Mason | 2 buildings, new | New | N1 | Different |
| 23 CPC High Point | 3 existing | BOM buys N1; the originals read as the District's fiber (open question) | N1 | Different |
| 24 Hazlet | 4 schools | None (gap 3) | n/a | Different |
| 31 Alpine | 2 existing | None; Plot's invented CAT6 removed (gap 2) | n/a | Different |
| 32 Manchester ph 3 | 3 existing | None; Plot's CAT6 removed (gap 16) | n/a | Same |
| 40 Adelphi | one per building, existing | None (separate sites) | n/a | Different |
| 69 Trenton CHS | 2 existing | Existing | n/a | Same |
| 72 Mountain Lakes HS | 3, placed by Plot | New | CAT6 (325 ft, warned) | Same |
| 109 Linde | 3, existing walls | New fiber is the job | N1 | Different |
| 129 Hardyston | 2 existing | Existing | n/a | Same |
| 132 Elmwood Park | 4 schools | None (separate sites) | n/a | Different |
| 140 Frankford, 142 Newmark | 3 each, guessed | New (rebuilder's pick) | N1 | Same |
| 146 Rocket | MDF, IDF (new rack) | New, design drop 7 | CAT6 | Same |
| 148 Somers Point, 159 Randolph, 161 Pinelands | per school, existing | None between schools | n/a | Different |
| 153 Spectrum 360 | 3, new racks | New (rebuilder's pick) | CAT6 | Same |

What it shows:

- **Existing closets** (14 jobs): the link is the owner's. EDC's designs either drew it as existing (Hillsdale, St Leo's, Watchung, Hardyston, Trenton, Varisco) or showed none (Alpine, Manchester). In no job did EDC buy a new backbone between two closets that were both already there, except CPC High Point, which is an open question.
- **New closets EDC builds** (8 jobs): a new backbone, CAT6 in one building, fiber between buildings or past 300 ft (Davion, Kent Place, Calvary, YMCA, Rocket, Mountain Lakes; Frankford, Newmark and Spectrum are the rebuilder's picks).
- **Separate schools** under one job: no backbone between them (Hazlet, Mountainside, South Amboy, Englewood, Elmwood Park, Adelphi, Somers Point, Randolph, Pinelands). Plot already does this with `riser sites separate`.

Schneider: the Schneider sets in the repo draw every IDF's backbone to the MDF on the riser (SE-011 SEC-C01) and buy 12-strand fiber (N1, N2) on 550 Madison, a large new building. Their closets default to "SW (By Others)". None of them says who furnishes a backbone between existing closets, so the existing-wall rule rests on EDC's jobs. The cable choice follows Isaiah's 2026-10-02 ruling: CAT6 to the existing switch, fiber when EDC pulls it.

### The rule Plot now uses

1. Separate sites: no backbone between buildings (unchanged).
2. The new closet's wall is existing: its backbone to the main closet is the owner's, drawn "Existing (By Others)", and nothing is bought.
3. The wall is new: a new backbone, one CAT6 (A1) in one building, 6-strand OM3 fiber (N1) between buildings.

The backbone stays on Plot's pick and follows the wall until you change it (`closet edit --backbone existing|none|new`, or `riser backbone edit`). `closet add` says which rule picked it. `closet list` shows it per closet. `job check` lists every pick. Issue does not warn about picks: with the owner's network as the default, it would fire on most new two-closet jobs.
