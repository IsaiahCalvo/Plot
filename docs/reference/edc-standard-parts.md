# EDC standard parts

Three questions, answered from EDC's ClickUp jobs (Sales Engineering space) and from maker docs. Checked 2026-10-02. Job links use neutral labels, not customer names.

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
