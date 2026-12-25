# EDC standard parts

Seven questions, answered from EDC's ClickUp jobs (Sales Engineering space), the Schneider shop drawing study in this repo, and maker docs. Checked 2026-10-02. Job links use neutral labels, not customer names.

Sections 4 to 7 were read from task text and comments only. The ClickUp calculator spreadsheets could not be opened in this round, and the daily ClickUp call limit ran out before every job was read, so counts in those sections are lower bounds.

## 1. Composite door cable ("banana cable")

**Answer.** EDC quotes it under its own SKU, `EDC-BANANA-CABLE`. The calculator line names the maker and the build: "Prymian, 2C22/4C22/3P22 FS/4C18" (Prysmian is misspelled in the sheet). That build matches Prysmian's **CAROL Composite Access Control Cable**, the version where only the reader pair bundle is shielded:

| Part | Rating | Jacket |
|---|---|---|
| **4ERS1S** | Riser (CMR) | Blue |
| **4EPL1S** | Plenum (CMP) | Yellow |

Inside one jacket you get four cables:

| Inner jacket | Cable | Use |
|---|---|---|
| Gray | 18 AWG, 4 conductors, unshielded | Lock power |
| Orange | 22 AWG, 3 pairs, shielded | Card reader |
| White | 22 AWG, 2 conductors, unshielded | Door contact |
| Blue | 22 AWG, 4 conductors, unshielded | Request to exit, or spare |

Prysmian sells it on 500 ft and 1,000 ft reels. EDC quotes 500 ft rolls (one job also shows a 250 ft line).

**How sure.** Brand and build: high. Two calculators name Prysmian and the build outright, and the build matches Prysmian's line card. Exact part number: medium. No job names 4ERS1S or 4EPL1S, and no job says whether EDC buys the riser or the plenum version. Ask purchasing which one they stock.

**How many jobs.** 15 jobs mention the banana or composite cable. Typical lines are "EDC Banana Composite Cable", "AC Banana Comp Cable" and "Composite Multipair Cable". It is EDC's default door cable on Verkada access control jobs. Prysmian is named in 2 of them:

- [Two-site school district, access control calculators](https://app.clickup.com/t/86a9ef3n4) (Prysmian, 500 ft)
- [Industrial building, cameras and access control](https://app.clickup.com/t/86ahqdwbm) (Prysmian, 250 ft)

Other examples:

- [Middle school, one door add-on](https://app.clickup.com/t/17tn9e9e1rn) (`EDC-BANANA-CABLE`, one 500 ft roll for a 300 ft run)
- [School, one door to the IT closet](https://app.clickup.com/t/86adw997u) ("run the banana cable")
- [Middle school redesign](https://app.clickup.com/t/86ag83194) (18 banana composite runs)
- [High school, 16 doors](https://app.clickup.com/t/86aevuq0b)
- [Municipal garage gate](https://app.clickup.com/t/86agrbzw3)

Source: [Prysmian CAROL composite access control line card (Wesco)](https://dev.wesco.com/content/dam/wesco/assets/brands/p/prysmian/docs/wesco-prysmian-composite-access-control-cables-linecard.pdf).

## 2. Pole cameras: media converters and switches

**Answer.** On exterior and parking-lot poles, EDC uses an **Altronix NetWay hardened outdoor PoE switch** mounted on the pole. It does not use a separate media converter. The NetWay takes fiber through SFP slots, or Ethernet from a wireless radio, and powers the cameras.

| Model | What it is | Where it shows up |
|---|---|---|
| **NetWaySP4BTWPX** | 4-port outdoor switch, 2 fiber SFP slots, in a NEMA box. Mounted with an **Altronix PMK2** pole kit. Backup batteries go in the same box. | 2 poles at a township park |
| **NetWay4EWPX** | 4-port outdoor PoE+ switch in a NEMA box | 2 utility poles, at a police department and a park gazebo |
| **NetWaySP8X**, **NetWay5BTQ**, **WP3**, **Trove1** | 8-port fiber switch, 5-port 802.3bt switch board, NEMA 4 outdoor box, and an Altronix enclosure | Park with about 20 light poles |

The poles get their link back to the building by fiber, by a Viper wireless radio (point-to-point or point-to-multipoint), or by a cellular gateway. Verkada pole mounts (`ACC-MNT-POLE-1`) hold the cameras.

**PhyBridge** is real, but EDC uses it for a different job: reusing old coax runs when analog cameras are replaced. It is not EDC's pole part. The models are:

- **NV-EC10-RL** (EC10), a coax-to-Ethernet switch at the head end
- **NV-ECLK** (EC-Link) or **EC-Link+**, one adapter at each camera
- **NV-CLR-024-10G** (CLEER24), a larger coax switch
- **NV-PL-RMEC10**, a rack kit for the EC10

**How sure.** Medium-high that Altronix NetWay is EDC's pole standard. Medium-high that PhyBridge is EDC's coax-reuse product.

**How many jobs.**

- Altronix NetWay on poles or outdoor sites: 5 jobs.
  - [Township park, cameras and wireless](https://app.clickup.com/t/86abama5y)
  - [Police department add-on cameras](https://app.clickup.com/t/86aam6fnk)
  - [Borough park with about 20 poles](https://app.clickup.com/t/86abaa2wn)
  - [Borough parks and water towers](https://app.clickup.com/t/86ak7rw41)
  - [Pool and pavilion camera package](https://app.clickup.com/t/86akhu40m) (the site notes say "hardened PoE switches (Altronix NetWay) recommended for outdoor poles")
- PhyBridge: 6 jobs.
  - [Church camera bid](https://app.clickup.com/t/86aat99cp) (EC10 plus 10 EC-Links)
  - [Housing authority camera upgrade](https://app.clickup.com/t/86ajdw5uy) (EC10 plus EC-Link+)
  - [Township cameras and access control](https://app.clickup.com/t/86aj9ma3z) (CLEER24 plus 23 EC-Links)
  - [Beach town outdoor cameras](https://app.clickup.com/t/86a8mbc2v) (PhyBridge quote asked for, for pole cameras)
  - [Borough park](https://app.clickup.com/t/86abaa2wn) (scoped first with PhyBridge, but the quoted revision uses Altronix)
  - [Small school cameras](https://app.clickup.com/t/86af31bej) (mentioned only)
- A plain fiber media converter (NVT, Veracity, Transition Networks, ComNet): no jobs found.

## 3. Wall access point mounting height

**EDC jobs.** No ClickUp job gives a mounting height for access points. Job notes only place them ("2 per hallway") or say that EDC mounts them. Treat EDC's height as unknown and ask the installers.

**Maker docs.**

- **Cisco Meraki:** wall-mounted APs "are typically deployed 10-15 feet (3-5 meters) above the floor facing away from the wall." Meraki suggests wall mounting when ceilings are 25 ft or higher, or when the ceiling is hard. Source: [Meraki, High Density Wi-Fi Deployments](https://documentation.meraki.com/Architectures_and_Best_Practices/Cisco_Meraki_Best_Practice_Design/Best_Practice_Design_-_MR_Wireless/High_Density_Wi-Fi_Deployments).
- **Juniper Mist:** "Placing APs between 8 to 15 feet (2.5 to 4.5 meters) high is highly recommended." Source: [Mist, Adding an AP for Location](https://www.mist.com/documentation/adding-ap-location/).
- **Ubiquiti UniFi:** no first-party height found. The UAP-AC-PRO quick start guide gives no indoor height. Ubiquiti's guidance says APs work best on the ceiling.
- **Aruba:** no first-party wall height found for indoor APs. Aruba's warehouse design guide covers high-mounted directional APs only.
- **Verkada:** does not make Wi-Fi access points.

**Recommendation for Plot.** Default a wall-mounted AP to **10 ft above the floor**. That is the low end of Meraki's 10 to 15 ft range and inside Mist's 8 to 15 ft range. Let the user change it.

**How sure.** High that this is what the makers say. EDC's own practice is unknown.

## 4. Lock power supplies on non-Verkada access control

**Answer.** EDC almost never builds a non-Verkada access system from scratch. Where a job names a lock power supply, it is the **Altronix AL600ULACM**: an AL600ULXB 6 A supply plus an ACM8 eight-output access power controller with a fire alarm input, in its own 15.5 x 12.23 x 4.5 in box. EDC also uses it on Verkada jobs, one per IDF, for maglocks and strikes that need more power than the controller gives.

No EDC job text names a Trove (Trove1, Trove2, TM1, TM2, TMV), eFlow, AL400, MOM5 or PD8, and none names LifeSafety Power. A search for "Altronix Trove" does match the parts list inside about 20 EDC access control calculators on about 15 jobs. That looks like a row in the calculator template, not a buy. Those files could not be opened in this round, so this is not proven either way.

The Schneider sets in this repo (Mercury, AMAG and Lenel jobs) show what a non-Verkada house draws:

| Set | Enclosure | Supply and distribution |
|---|---|---|
| Two Lenel jobs | LifeSafety Power unified enclosure (FPO150/250, E8M2 or E8M3 box) | FPO150, FPO250, FPO75 boards; D8 or M8 distribution |
| Two AMAG jobs | AMAG enclosure for the controller | Altronix **AL600ULXB + ACM8CB** in a lock power box; AL1012ULXPD8 for the panel |
| One of them | Duress and device power | AL400ULACM (later struck) and AL400ULX (deleted) |

**How sure.** High that AL600ULACM is the Altronix part EDC names. Low on Trove: it may be in the calculator, but no job says EDC bought one. High on what Schneider draws.

**How many jobs.** 2 EDC jobs name the AL600 family. 3 more touch non-Verkada access control but reuse or replace the old system. 0 name Trove, eFlow, MOM5, PD8 or LifeSafety Power in task text.

- [Office suite, glass door maglock](https://app.clickup.com/t/86ajnb5aw) (AL600ULACM, the "power supply + fire relay" line)
- [Middle school redesign, headend per IDF](https://app.clickup.com/t/86akfj23q) (one AL600 in each of 3 IDFs, next to Verkada controllers)
- [Elementary school, Verkada or i-PRO option](https://app.clickup.com/t/86ak6fmf9) (the i-PRO option keeps the existing Mercury panels)
- [Two NC schools, LenelS2 replaced by Verkada](https://app.clickup.com/t/86ak0g6hg)
- [NC schools, intercom door strike](https://app.clickup.com/t/86aj6nhyp) (a plain 12 V 2 A supply at the IDF, driven by the intercom relay)

**Recommendation for Plot.** Default lock power to the **Altronix AL600ULACM** (Plot already has its size and outputs in `docs/reference/products/closet-gear-sources.md`). Offer the **Trove2M2** with Mercury boards and the **LifeSafety Power FPO** unified enclosure as the two other picks, for Mercury, Lenel or AMAG jobs.

## 5. Verkada controller choice by door count

**Answer.** EDC picks the controller from how many doors land in one closet:

| Doors in one closet | What EDC used |
|---|---|
| 1 | **AC12** in the MDF or near the door. Also used as the RS-485 host for wireless lock PIMs. |
| 1 to 4 | **AC42**. From September 2026 the calculator (V2.1.2) uses the **AC43** in its place. One job asked for an AC42 for a single door and got an AC43. |
| 5 to 8 | **Two AC42s** (or AC43s) in the MDF. Small separate buildings get an AC12 each instead. No job used an AC62 for 5 to 8 doors. |
| 13 to 16 | **AC62** (16 doors). One 13-door job was one AC62. |
| More, per IDF | A mix: an AC62 for the big group, AC42s for groups of 4, and AC12s for the PIMs. |

Intercom doors (TD53) are wired as their own one-door controller. A note gives the reason: it "prevents the need to double license the intercoms and the doors." No job explains AC42 plus AC12 against AC62 by cost. AX11 (I/O) is named on 2 jobs whose text was not read. AC41 is not named on any job.

**How sure.** High for 1 door (AC12), 13 to 16 doors (AC62), and the AC43 swap. Medium for 5 to 8 doors: one clear job (two AC42s for 5 doors). Low on why: only the intercom license note.

**How many jobs.** 17 jobs name the AC42, 6 the AC62, 4 the AC43, 2 the AX11. Examples:

- [School district, three schools](https://app.clickup.com/t/86a9tpp35) (7 doors: 2 intercoms on their own, 5 doors on two AC42s in the MDF; the other schools use one AC12 per door)
- [Parish campus, 13-door add](https://app.clickup.com/t/17tn9e9e1ry) (three AC12s and two AC43s across five buildings; "AC43 replaces AC42")
- [Office, one paired door](https://app.clickup.com/t/86akkh7e0) (asked for an AC42, designed with an AC43)
- [Elementary school redesign](https://app.clickup.com/t/86ajzwj2k) (13 doors on one AC62)
- [Middle school redesign, headend per IDF](https://app.clickup.com/t/86akfj23q) (IDF-1: AC62 for 15 doors, two AC42s, three AC12s for PIMs; IDF-2: one AC42 and two AC12s; IDF-3: one AC12)
- [Office suite, server room door](https://app.clickup.com/t/86ajnb5aw) (one AC12)
- AX11 named, not read: [District access control, archived](https://app.clickup.com/t/86a7w2r64), [District door position questions](https://app.clickup.com/t/86ae18z71)

**Recommendation for Plot.** Count wired doors per closet and suggest: 1 door, AC12; 2 to 4, AC43; 5 to 8, two AC43s; 9 to 16, AC62; more, AC62s plus AC43s for the rest. Each TD53 intercom counts as its own controller. Each group of PIMs gets an AC12. Let the user change the pick.

## 6. Wall racks in IDFs

**Answer.** EDC hangs small **wall-mount racks**. Sizes seen are **6U** for a small add-on (one PoE switch, one patch panel, one UPS) and **14U to 18U** for a store or school closet. The only maker named is **Middle Atlantic** (EWR series, `MA-EWR-10-17SD or similar`). One customer asked to replace an open 18U wall rack with a locked, closed cabinet with more depth for bigger switches. No job names Chatsworth, Great Lakes, Tripp Lite, StarTech or Hoffman as a rack, and no job says swing gate or fixed.

Note: the job that names `MA-EWR-10-17SD` calls it a 6U rack. That part is the 10U, 17 in deep EWR. Treat the U count on that job as unsure.

**What Schneider draws.** From `docs/reference/schneider/study/wall-fields-and-racks.md` and `docs/ui/build-v4/closets/schneider-survey.md`:

- IDF: **Chatsworth 40U wall-mounted floor support cabinet** (13492-772), drawn closed, then opened in a dashed zoom.
- MDF: **Chatsworth 45U two-post rack** (46353-703) and a Chatsworth cabinet (TSZ1528147).
- A **22U wall-mount open-frame rack** for an intercom head end, with a side view at 1 ft deep.
- Contents top to bottom: fiber enclosure (Belden ECX-02U), 2U cable manager (Chatsworth 35441-702), then 24-port patch panel, 48-port switch, 24-port patch panel ("sandwiched"), and an APC UPS at the bottom.
- The backboard: 3/4 in fire-rated plywood 6 in above the floor; wall rack bottom 1 in above the floor.

**How sure.** Medium on 6U and 14 to 18U wall racks. Low on the maker (one job). High on the Schneider details.

**How many jobs.** 6 jobs talk about an IDF or MDF rack:

- [Park cameras, rack in the coach's box](https://app.clickup.com/t/86aav0623) (6U wall rack, 48-port PoE switch, 24-port patch panel, UPS)
- [Warehouse, fiber between two IDFs](https://app.clickup.com/t/86aajkadd) (two wall racks, Middle Atlantic EWR, fiber cassette in each)
- [School campus, rack cleanup](https://app.clickup.com/t/86ac19xar) (open 18U wall rack to a locked, closed, deeper one, new UPS)
- [Retail store](https://app.clickup.com/t/86akgzyjb) (14U to 18U wall rack from the GC; EDC adds switch, patch panel, cords, UPS)
- [Library network](https://app.clickup.com/t/86ae972w3) (gateway and 24-port switch in a basement wall rack)
- [Camera job, rack caveat](https://app.clickup.com/t/86abu0jb7) ("MDF rack must have 2U available for switch and patch panel")

**Recommendation for Plot.** Default an IDF to a **Middle Atlantic EWR wall rack, 12U, closed and lockable**, and fill it in Schneider's order: fiber box, cable manager, then patch panel and switch pairs, UPS at the bottom. Offer 6U for a one-switch add-on and 18U when the contents need it. Let the user pick "existing rack, by others" so EDC draws only what it adds.

## 7. IDF uplinks: Cat6 or fiber

**Answer.** Inside one building, EDC connects new gear with **Cat6** to the customer's existing network. The customer's IT gives the port. EDC runs **fiber** only between buildings, or between closets more than about 300 ft apart. The fiber named is **3-pair (6-strand) OM3 multimode**, armored, ending in a rack-mount fiber cassette at each end. One job runs it aerial on existing trays. No job names single mode, OM4, or a strand count above 6.

**How sure.** Medium-high for fiber between buildings and its type (OM3, 6 strands). Medium for Cat6 inside a building: jobs say it, but none compares it to fiber in words.

**How many jobs.** 5 fiber jobs, 4 Cat6-to-existing-network jobs:

- Fiber:
  - [Warehouse, two IDFs](https://app.clickup.com/t/86aajkadd) (about 300 ft of armored 3-pair OM3 between two IDFs, fiber cassette in each rack, connects the two existing switches)
  - [Industrial site, aerial fiber](https://app.clickup.com/t/17tn9e9eegu) (3-pair fiber from the main building to each outbuilding, on trays)
  - [Township, admin to senior center](https://app.clickup.com/t/86adey6ed) (300 to 400 ft between buildings)
  - [City fiber run](https://app.clickup.com/t/86ah2q09u) (survey only)
  - Pole sites get fiber or wireless to an Altronix NetWay (section 2)
- Cat6 to the existing network:
  - [School district, three schools](https://app.clickup.com/t/86a9tpp35) (AC42s "require internet connection via Cat6")
  - [Park cameras](https://app.clickup.com/t/86aav0623) (the customer's IT "will provide an Ethernet drop")
  - [Camera job, rack caveat](https://app.clickup.com/t/86abu0jb7) (new switch goes in the existing MDF rack)
  - [Library network](https://app.clickup.com/t/86ae972w3) (moves the ISP feed to the new gateway on a patch)

**Recommendation for Plot.** Default an IDF uplink to **Cat6 to an existing switch**, labeled "port by owner IT." When the run is over 300 ft or leaves the building, switch the default to **6-strand OM3 multimode fiber**, armored, with a fiber cassette at each end. Let the user change strand count and type.
