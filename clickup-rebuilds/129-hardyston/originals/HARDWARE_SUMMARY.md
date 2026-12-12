# Hardyston Township PD — Hardware Summary

**Source design:** `hardyston_township_design_doc_from_skill.vsdx`  
**Pages rolled up:** Lower Level (Town Hall) + Upper Level (PD Area)  
**ClickUp:** [86aj9ma3z](https://app.clickup.com/t/86aj9ma3z)  
**Address:** 149 Wheatsworth Rd, Hamburg, NJ 07419, USA  
**Updated:** 2026-07-30 (intercom #3 + survey contingency + relay callouts)

---

## Camera hardware (site totals)

| Qty | Model | Description | Lower | Upper |
|----:|-------|-------------|------:|------:|
| 6 | **CP63-1TBE** (BOM) | 4K Outdoor PTZ, ~30-day class | 6 | 0 |
| 2 | CD53-256E | 5MP Outdoor Dome, ~30-day | 1 | 1 |
| 18 | CM42-256 | 5MP Indoor Mini Dome | 9 | 9 |
| 2 | CM42-256S | Mini dome split (jail / secure) | 0 | 2 |
| 1 | CY53-512E | Dual-sensor (outdoor-rated SKU) | 0 | 1 |
| **29** | **TOTAL** | **Cameras** | **16** | **13** |

> **BOM note (2026-07-30):** Calculator **Bill of Materials** uses **CP63** (not CP53) and **2× VX52** viewing stations. Older design notes that said CP53-E / 1 viewing station should follow the calculator BOM unless sales reverts the SKU.

### Supporting camera / network

| Qty | Item | Notes |
|----:|------|-------|
| 2 | New external Cat6 runs | Most existing coax reused |
| TBD | Phybridge NV-CLR-024-10G + NV-Link | Coax → Ethernet/PoE at MDF; up to 30W PoE |
| 6 | ACC-MNT-CORNER-1 + ACC-MNT-XLARM-1 | PTZ mounts (BOM: all 6 PTZs) |
| 2 | VX52 + LIC-VX-5Y-CAP | Viewing stations (BOM) |
| 6 | ACC-POE-60W | PoE++ injectors for PTZs |
| 1 | NV-CLR-024-10G | Phybridge CLEER24 EoC switch |
| 23 | NV-ECLK | Phybridge EC-Link adapters |
| 1 | LENSUPS1500a | UPS |

### Calculator inputs (video)

| Input | Value |
|-------|------:|
| Indoor cameras | **21** (18 CM42 + 2 CM42-S + 1 CY53) |
| Outdoor cameras | **8** (6 CP53-E + 2 CD53-E) |
| New Cat6 camera runs | **2** |
| Monitors | **1** |
| Data switches (standard PoE) | **0** (Phybridge path — price separately) |

---

## Access control hardware (site totals)

| Qty | Model | Description | Lower | Upper |
|----:|-------|-------------|------:|------:|
| 39 | AD34 | Card readers | 16 | 23 |
| **3** | **TD53** | **Intercoms** | **1** | **2** |
| 3 | AC62 | Controllers | 1 | 2 |
| 1 | AC42 | Controller | 1 | 0 |
| 1 | iPad DS | Desk answer station | 0 | 1 |
| **3** | **ACC-IOX-RELAY** | **Security relays (intercom path)** | **1** | **2** |

BOM standardizes on **TD53-HW** (per-page Visio BOM text may still say TD52 in places — treat as TD53).

### Intercom map (as drawn)

| Tag | Floor | Pairing / function |
|-----|-------|--------------------|
| **INTCOM-1** | Lower (Town Hall) | Controls **AC-1-1** — reuse electrified exit device — **ACC-IO-RELAY** paired to TD53 — NEW Cat6 run |
| **INTCOM-2** | Upper (PD) | Controls **AC-2-1** — reuse electrified exit device — **ACC-IO-RELAY** paired to TD53 |
| **INTCOM-3** | Upper (PD) | Paired to **AC-2-8 (DR)** — **does not own door control** (dual-reader requirement). Paired in Command to **unlatch** the door only |

### Door counts

| Metric | Lower | Upper | Total |
|--------|------:|------:|------:|
| AC door labels (survey walkthrough) | AC-1-1 … AC-1-13 (**13**) | AC-2-1 … AC-2-13 (**13**) | **26** |
| Dual-reader (DR) doors | 4 | 8 | **12** |
| AD34 readers (panel / design) | 16 | 23 | **39** |
| AC panel closets | IDF-1 | IDF-3 | **2** |
| IDF-2 | No AC/camera HW | — | — |

### Single vs dual readers

| Type | Doors | Readers (nominal) |
|------|------:|------------------:|
| Dual-reader (IN/OUT) | 12 | 24 |
| Single-reader | ~14 | ~14 |
| **Design AD34 total** | — | **39** |

Simple door math (12×2 + 14×1 = 38) vs **39 AD34** / panel counts is part of the survey variance below.

### Calculator / BOM inputs (AC)

| Input | Value |
|-------|------:|
| Intercoms | **3** (TD53) |
| Intercom licenses | **3** × LIC-TD-5Y-CAP |
| Security relays | **3** × ACC-IOX-RELAY |
| AC-enabled doors **labeled** (walkthrough) | **26** |
| Door licenses **in budgetary BOM** | **25–26+** — see survey contingency |
| Control panels installed | **4** (3× AC62 + 1× AC42) |
| Panel closet locations | **2** |
| DPI-only doors | **0** (unless discovered) |
| Locksmith | **Reuse** electrified mortise / exit devices |

---

## ⚠️ Survey contingency — readers at panels vs doors observed

**Callout (budgetary quote):**

Readers observed / wired at the existing **CCURE panels** (**39 AD34 positions in design**) exceed the number of **physical doors identified during the site walkthrough** (**26 labeled openings**).

**Likely causes (not mutually exclusive):**
1. **Missed openings** during the walk — doors not walked or not obvious (secure areas, secondary entries, interior partitions).
2. **IN/OUT (dual) readers** already present at panels but not all marked as (DR) on the plan during survey.
3. Upper-level note still lists **~3 unknown readers/doors** at IDF-3 to be discovered at install.

**BOM posture:** Additional **door licenses** (and related capacity) beyond a strict 1:1 of walkthrough-labeled doors are intentional **budgetary contingency** so the quote can absorb openings discovered when panels are replaced / circuits are traced.  
This is **not** a commitment that every spare license maps to a known door today — reconcile door-for-door at pre-install verification.

| Source | Count | Notes |
|--------|------:|-------|
| Walkthrough-labeled AC doors | **26** | AC-1-1…13 + AC-2-1…13 |
| Design AD34 reader count | **39** | Matches panel-side observation rollup |
| Dual-reader doors marked (DR) | **12** | Explains part of reader > door gap |
| Budgetary door licenses (example BOM) | **25** | Confirm final license qty vs contingency intent |
| Upper unknown / TBD | **~3** | IDF-3 note on design |

---

## ⚠️ Relay logic — review required before firm quote

**Callout:**

Upper-level existing system has **complex relay logic** observed at IDF-3 / PD area. This must be reviewed and engineered to quote **like-for-like functionality** on Verkada (sequences, interlocks, delayed egress, multi-door unlocks, intercom-to-unlatch, etc.).

| Area | Notes |
|------|-------|
| **IDF-3 (Upper)** | Design note: *Complex relay logic observed — requires review to quote like-to-like and match functionality.* ~3 unknown readers/doors. |
| **INTCOM-1 / INTCOM-2** | Standard path: TD53 + ACC-IOX-RELAY unlocks paired exit-device door (AC-1-1, AC-2-1). |
| **INTCOM-3** | Special case: dual-reader door **AC-2-8 (DR)** — intercom **does not control the door as a reader owner**; Command pairing to **unlatch** only. Confirm Verkada programming + whether third **ACC-IOX-RELAY** is required for that unlatch path. |
| **Altronix AL600ULACM** | BOM PSUs power BEST electrified handles; FAI / relay output mapping must be verified against existing sequences. |

**Do not treat the AC BOM as a complete functional match** for multi-door / relay sequences until this review is done (or until a site return / photo review of existing relay boards is complete).

---

## Per-floor BOM (as drawn)

### Lower Level — Town Hall

**Access:** (16) AD34 · (1) TD53 INTCOM-1 · 1× AC62 + 1× AC42 at IDF-1  
**Cameras:** (6) CP53-E · (1) CD53-E · (9) CM42 · (1) new external Cat6  

### Upper Level — PD Area

**Access:** (23) AD34 · (2) AC62 at IDF-3 · (2) TD53 (**INTCOM-2**, **INTCOM-3**) · iPad desk station · (12–15) access points note  
**Cameras:** (9) CM42 · (2) CM42-S jail · (1) CY53 · (1) CD53-E · (1) new external Cat6  

---

## Open items before firm (non-budgetary) quote

1. **Survey reconciliation:** Trace panel reader circuits → doors; close the **39 readers vs 26 labeled doors** gap (missed doors vs unmarked duals vs spare/abandoned).
2. **Relay logic review** (upper / IDF-3) for like-for-like Verkada sequences — see callout above.
3. Confirm **INTCOM-3** programming model (Command unlatch of AC-2-8 DR) + third security relay need.
4. Confirm **Phybridge** switch quantity / which closets get NV-CLR units.
5. License term locked at **5Y** in current BOM — confirm with customer.
6. Camera **storage tier** (30/60/90 day SKUs) still TBD on video package.
7. Whether **viewing station** monitor/hardware is EDC-furnished.

---

## Local files

| File | Role |
|------|------|
| `hardyston_township_design_doc_from_skill.vsdx` | Working design (incl. Solution Summary page) |
| `HARDWARE_SUMMARY.md` | This rollup + budgetary callouts |
| `PROJECT_CONTEXT.md` | Kickoff / ClickUp context |
