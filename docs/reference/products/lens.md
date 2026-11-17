# LENS: Lockdown and Emergency Notification System

LENS is EDC's own product. It is not a box you buy from a maker. EDC designs it, builds the controller, and installs it with paging, phones, strobes and signs that EDC already sells.

Researched 2026-10-01. Public sources only, plus a read-only search of Isaiah's Gmail. "Not public" means no source said it. Those gaps need Isaiah or EDC's own install files.

## What it is

- One action starts a lockdown, an evacuation, a shelter-in-place or an active-threat alert.
- Three ways to start it: a lockdown button, a code dialed on any phone in the building, or an app on a phone.
- Once started, it runs by itself. EDC says alerts go out "within 20 seconds".
- What happens: a recorded message over the PA, strobes and LED beacons, LED sign boards, calls to cell phones and desk phones, PC screen pops, emails, texts, and recorded calls to 911 and the police with the location of the button that was pressed.
- Outdoor areas (parking lots, sports fields) are covered by wireless speakers and beacons. EDC stresses these are UHF radio, not Wi-Fi.
- Video can be tied in so police can find the threat.
- One press article says it also signals the access control system to stop doors from unlocking.
- Patented. US 9,553,992 B1, "Automated emergency notification system", filed 2016-04-29, issued 2017-01-24. Inventor Al Harnisch (EDC's CEO). Assignee Eastern DataComm LLC.

Sources: [EDC emergency notification page](https://easterndatacomm.com/solutions/emergency-notification-systems/), [EDC LENS info sheet (PDF)](https://easterndatacomm.com/wp-content/uploads/2025/02/EDC-LENS.pdf), [Google Patents US9553992](https://patents.google.com/patent/US9553992), [NJB patent news, 2017](https://njbmagazine.com/njb-news-now/eastern-datacomm-announces-us-patent-approval-automated-emergency-notification-system/), [NJB "will handle disaster"](https://njbmagazine.com/monthly_articles/will-handle-disaster/).

## The product family

| Name | What it is | Source |
|---|---|---|
| LENS I, Audio only | Needs a Mitel (ShoreTel) phone system. Panic button, message over the existing PA, calls to police and staff, PC screen pops, phone app | LENS packages sheet |
| LENS II, Audio and visual | Adds strobe lights (beacons) and a "Strobes On" button. Works with other phone systems, with fewer features | LENS packages sheet |
| LENS III, Complete | Adds evacuation and shelter-in-place events, LED sign boards, UHF radio to wireless strobes, signs and horn speakers, and solar battery backup for the wireless receivers | LENS packages sheet |
| OPTICS | Watches and tests the LENS parts all the time and reports faults | LENS + OPTICS sheet |
| LENS + OPTICS | The on-site system (controller in the building) | LENS IP page |
| LENS IP | Newer cloud version for multi-site customers. Same integrations | LENS IP page |

Packages "start at $6,000" (older sheet, no date printed).

Sources: [LENS packages sheet (scanned PDF)](https://easterndatacomm.com/wp-content/uploads/2025/03/LENS-pkges.pdf), [LENS + OPTICS sheet (PDF)](https://easterndatacomm.com/wp-content/uploads/2025/03/LENSOPTICS-by-Eastern-DataComm.pdf), [LENS IP page](https://easterndatacomm.com/solutions/lens-ip/), [EDC LLM information page](https://easterndatacomm.com/llm-information/).

## Parts of a LENS system

| Part | What it does | How it connects (public) | Maker and model |
|---|---|---|---|
| LENS controller | EDC's own box. Watches the triggers and fires every output | Phone lines from the phone system (patent). Network for screen pops, email and signs. Battery backup | EDC. Not public |
| Lockdown button | Wall "mushroom" or "stopper" plunger with a safety cover, in main offices, cafeterias and gyms | Not public. A dry contact to the controller is the likely form | Not public |
| "Strobes On" button | Turns strobes on for other announcements (LENS II and III) | Not public | Not public |
| Event buttons | A cluster of buttons in a secure spot such as the main office, one per event type (patent) | Not public | Not public |
| Phones | Any phone dials a code. The phone system rings two "virtual extensions"; the controller sees both lines ring at once and starts the alert (patent) | Two phone lines into the controller | Mitel MiVoice Connect (ShoreTel) at Maywood, St. Joseph's, Dover, Park Ridge, Midland Park |
| PA speakers | Play the recorded message | Through the existing paging head-end | Existing system. Bogen is a paging brand EDC bids |
| Strobes and LED beacons | Red beacons at entrances, halls, cafeterias, gyms, band rooms | Wired, or UHF radio for outdoor and far spots | Not public |
| LED sign boards | Text message at entrances and the auditorium | Not public (network or radio) | Not public |
| Wireless horn speakers and beacons | Outdoor coverage, about one mile radio range (patent) | UHF radio receiver, solar battery backup | Not public |
| Screen pops, email, text | Desktop and phone alerts | Network | Not public |
| 911 and police calls | Recorded message with the button location | Through the phone system | Mitel E911 at Maywood |
| Access control | Stops doors from unlocking | Not public | Not public |

Sources: patent; [Midland Park case study (PDF)](https://easterndatacomm.com/wp-content/uploads/2025/03/Midland-Park-Public-School-Case-Study.pdf); [Maywood case study (PDF)](https://easterndatacomm.com/wp-content/uploads/2025/03/Maywood-Public-Schools-Case-Study.pdf); [St. Joseph's case study (PDF)](https://easterndatacomm.com/wp-content/uploads/2025/02/St-Josephs-School-For-The-Blind-Case-Study-2-.pdf); [Lenape Regional](https://easterndatacomm.com/about-us/case-studies/lenape-regional-high-school-district/), [Park Ridge](https://easterndatacomm.com/about-us/case-studies/park-ridge-school-district/), [Dover](https://easterndatacomm.com/about-us/case-studies/dover-school-district/) case study pages.

## How the patent says it works

This is the 2016 patent. The shipped product may differ.

1. A person dials a code on any phone.
2. The phone system plays a countdown ("Lock Down initiating in 4, 3, 2, 1"). Hanging up stops it.
3. If the caller stays on, the phone system rings two virtual extensions at once. Each is an analog line output with its own ring generator (about 90 V AC ring).
4. The controller has two phone line inputs with ring detectors and an AND gate. Both must ring at once. This stops a stray call from setting it off.
5. The controller then turns on lights, plays messages on the paging and warning speakers, shows text on displays, dials emergency services, and sends a UHF radio signal to remote units.
6. Wall buttons, wireless pendants, key fobs and the phone app are other ways in.

## What goes inside the LENS enclosure

Not public. No install guide, wiring diagram, panel photo, BOM or submittal was found on the web or in Isaiah's Gmail. From the patent and the package sheet, a LENS panel most likely holds:

- the LENS controller board (two analog phone line inputs, button inputs, relay outputs);
- a 12 or 24 V DC power supply with battery backup (EDC says it keeps working through a power or network outage);
- relays or a relay board for strobe and beacon circuits;
- an audio output to the paging head-end;
- a UHF radio transmitter and antenna lead (LENS III);
- a network connection (screen pops, email, signs, OPTICS monitoring);
- terminal strips for field wiring.

Treat that list as a guess until Isaiah confirms it.

## Gmail search (read-only)

Searched subjects, bodies and file names for LENS, lockdown, lockdown notification and Eastern DataComm. No LENS documents. The only EDC work thread is a forwarded paging bid (Bogen) for a school district, with bid drawings and a spec. Isaiah's EDC mail is in Outlook (icalvo@easterndatacomm.com), which was not searched.

## Gaps

- Controller hardware: maker of the board, size, power draw, terminals.
- Enclosure: maker, size, what is on the backplate.
- Button, strobe, beacon, sign and wireless receiver makes and models.
- Cable types to each field device.
- How LENS hands off to access control (relay to a Verkada AUX input is one likely way; the AC42 guide says its AUX inputs can start a lockdown).
- Whether LENS IP still uses an on-site controller.

## LENSLD2 discreet wired duress button

EDC's own number. EDC's Cape May PD access control calculator (2026) lists `LENSLD2`, "Discreet Alarm Wired Push Buttons", beside `LENSLD1`, "Alarm Button Wall Mount Duress". Maker, model, size and terminal names: **not published** (a ClickUp search for LENSLD2 on 2026-11-10 found nothing more). Plot names the part by EDC's number, draws it as a small box under a desk top, and gives it one closed contact, C and NC. Library Typical I10 puts it on a Verkada alarm zone.

## LENSSPKR8 angled metal wall speaker

EDC's own stock number. EDC's LENS Paging Calculator (Specialty Steel quote, sheets "Speakers & Horns" and "Database") lists `LENSSPKR8`, "Angled Metal Wall Speaker with Volume Control (EDC Preferred Speaker)". Maker, model, taps and size: **not on the calculator**. Plot names EDC as its maker on the Bill of Materials (paging product `lensspkr8`); the Device keeps the wall baffle Typical it is drawn with.

## LENSSPKR2 ceiling speaker (Bogen S86T725PG8WVR)

EDC's number for a Bogen speaker. NWR7's System Surveyor Elements list (SO 118541, 2025-11-06) prints all 24 rows as "LENSSPKR2 - Off-White Flush mount 25V/70V Ceiling Speaker with Volume Control", maker Bogen, model BOG-S86T725PG8WVR. Amity's paging quote (2025-05-27) sells LENSSPKR2 as "Indoor Ceiling Speaker w/ Vol Control (Off-White)", with LENSSPKENC (drop ceiling enclosure) and LENSBRDG (tile bridge) as separate lines.

| Fact | Value | Source |
|---|---|---|
| Model | S86T725PG8WVR: S86 8 in cone, T725 4 W transformer, off-white grille (W), recessed volume control (VR) | Bogen grille sheet 54-7777-08A |
| Size | 13 in grille, 3-1/4 in assembly depth | same |
| Taps | 4, 2, 1, 1/2, 1/4, 1/8 W at 25 V or 70 V | same |
| Terminals | No screw strip: that is the BR suffix. Lead names and how the VR control sets the level: **not published** on the sheet | same |

Plot: paging product `lensspkr2`. A speaker Device typed LENSSPKR2 (or BOG-S86T725PG8WVR) buys Bogen S86T725PG8WVR on the Bill of Materials, and the row also prints "EDC LENSSPKR2". No Typical draws the VR speaker yet: its leads are not published, so its wiring is left out rather than drawn on the BR strip it does not have.

## LENSSPKR8 and LENSSPKR12

NWR7's meeting notes (ClickUp, 2025-06-11) list "Wall Speakers ... LENSSPKR8" and "Outdoor Horns ... LENSSPKR12". That matches the calculator's LENSSPKR8 above. Neither source names a maker part for either, so LENSSPKR8 stays EDC's own stock in Plot and LENSSPKR12 is not added.

## LENS-3 (KAL-670, Amity Orange)

Sources: Amity Regional SD 5 LENS and PA System Solution Summary (2025-05-27), the Orange LENS-3 System Surveyor report (2025-06-24) and NWR7's meeting notes (ClickUp, 2025-06-11). Every part is sold by EDC's own number. No maker, model, size, current draw or terminal is published for any of them.

| EDC part | Quote words | Plot |
|---|---|---|
| LENSBASE3A | LENS 3 Bundle: controller with customer configuration, wireless notification base station, Stopper station with cable run, lockdown plus 3 custom announcements, ATS signboard and integrator | Block LENS-3 (tag LENS), product `lens-3`. Built on the LENS-2 board (lens-design.md 7), so it takes the LENS-2 strobe circuits, X10 and X11. Wall layout box at the LENS-2 cabinet's size: the base station's size is not published |
| LENSANTEXT | LENS-3 Large Antenna Assembly | Block ANT |
| LENSWRI1 | Indoor RF Receiver | Block WR, Model LENSWRI1 |
| LENSWRO1 | Outdoor RF Receiver ("LENS 3 Wireless Receiver (Pole)" on the survey) | Block WR, Model LENSWRO1 |
| LENSWRPAG | Indoor RF Receiver for LENS 3 Paging Int. | Block WR, Model LENSWRPAG |
| LENSSP1, LENSSP3 | Small and Large Solar Panel Charger ("LENS 3 Pole Solar Panel") | Block SPC, Model picks one |
| LENSHORN1 | Wireless Horn Speaker (Indoor/Outdoor) ("LENS 3 Wireless Horn") | Block WHN |
| LENSINTTEL3 | Non-Mitel Integration (the LENS-2 quote sells LENSINTTEL2) | Bought with a LENS-3 head end |

Left out, for want of a source: Typicals for the receiver, horn, solar panel and antenna (no terminals, cable or mounting published), the radio's maker (lens-design.md calls Visiplex likely, from one call note, not a document), and the base station's own wiring.

## Amity paging extras

- Bell controller: Amity's paging quote sells LENSBELLWM, "ASAPLING Wall Mount Bell Controller". It names Sapling but no model, so Plot adds no part for it. EDC's answer lists it with the head end, "Wall Mount Bell Controller, Quantity 1 - LENSBELL WM" (PAGING Bethany p3), and draws no detail for it. An MC typed LENSBELLWM takes no Typical (not the Z1 Sapling SMA 3000 master clock), keeps one CAT 6 (A1) to a switch port, and lists as "Sapling, Wall Mount Bell Controller, LENSBELLWM" on the Bill of Materials and the wall layout (KAL-805). `--typical Z1` puts the master clock back.
- VoIP phone: LENSNQPHONB is Bogen NQ-T1000, "Nyquist VoIP Phone - LCD Display". Added as paging product `nq-t1000` from Bogen's sheet 750-00028A: 802.3af Class 2 (1.8 to 2.3 W), LAN and PC RJ45 ports, desk or wall. A Device typed LENSNQPHONB or NQ-T1000 buys it. No Block or Typical: the job places none on a plan.
