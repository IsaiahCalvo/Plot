# Job 69: Trenton Public Schools, Central High School Verkada demo (ClickUp 86ad7mv7v)

- ClickUp: read only. Same design as job 68 ("Trenton Demo Camera DesignSOW_022326.pdf"); this is page 1 (Central High School) plus its BOM on page 3.
- Job: jobs/Trenton Central High School/ ("Trenton Central High School, Video Surveillance and Intercom Demo.plt", "Trenton Central High School Demo.pdf"). Built Nov 14 on df9aae89.
- 15 pages on 11x17. `job check` passes 11/11. 21 Devices: exterior CF83-E, CB62-E, CH63-E (corner arm), BZ11 horn, TD53 intercom; interior 7 CY63, CF83, CH63, 7 CD63.

## How it was built
- Two plan sheets from the design page: B01 site plan (exterior cameras) and B02 first floor (interior), both 1" = 100' (scale guessed from the building length on the aerial; field verify). Vector marks stripped, images kept.
- Typicals (after renumber): A1 TD53 intercom (library A9, contact, REX and strike existing), Q1 CB62-E junction box, N1 CD63, P1 CF83-E junction box, P2 CF83 surface, R1 CH63-E corner + large arm + pendant, R2 CY63 + junction box, R3 CH63 ceiling. CY63, CH63 and CF83 each got their own Typical made from the -E spec so the BOM counts the right model.
- Closets: MDF and an IDF (guessed spot, mid-building), both existing with school network and rack; backbone marked existing. Exterior and far interior runs typed 120 to 250 ft to stay under 295 ft. AL600 lock power hidden.
- BOM rows: ACCX-TBL-3 answer station, lift. Licenses 5 years.

## Plot vs the design BOM
- TD53, CB62-E, CH63-E + arm, CH63, CF83, 7 CY63, 7 CD63, BZ11, ACCX-TBL-3, lift: same.
- Design BOM lists 2 CF83-E but the plan calls out only 1; Plot has 1 (followed the plan).
- Design reuses existing Cat5 for swapped cameras; Plot draws a new run to every Device (21 runs).
- Plot adds CD63 recessed mounts and weatherproof boxes the design does not list.

## Plot gaps and faults
1. Interior CY63 (dual sensor) and CH63 (multisensor) are treated as one lens: `device view --heads` fails "has one lens"; only the -E models take heads. Used one heading.
2. BZ11 still has no Typical: BOM row prints "Video Surveillance, no Typical yet" with no maker; issue warns no back box, voltage or label (same as job 68).
3. Drawn parts don't follow patched/replaced rows (same as job 68).
4. A camera on a Typical of the -E model is counted as the -E model; needed separate Typicals (same as job 68).
5. No per-Device "reuse existing cable".
6. A cable on a Sheet with no closet spot has no length and no warning beyond "no length"; had to type lengths by hand.
7. Typing the model on an indoor PoE injector clears its maker; `gear set --maker` again fixes it.

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 15 Pages, check passes.
- 2 still: HN-1-01 BZ11 warnings, same as 68-4.
- 1, 3-7 not re-tested.

## Lead thread, Nov 15 (8b3d11de): BZ11 FIXED
- Library V31, Verkada BZ11 network horn (PoE+ 802.3at 25.5 W, IP66, 7.8 x 10.8 x 11.3 in, BZ11 datasheet), outdoor CAT6 home run labelled HN-xx-yy from a weatherproof box through the gland. `block typical <job> HN V31` (or `device set <job> <horns> --typical V31`) clears the no back box / voltage / label warnings and the BOM row takes maker Verkada.


## Re-check Nov 15 on lead 554349f4 (rebuild thread)
- 2 FIXED and applied: HN-1-01 (and Block) on library V31. Same zone warning as 68 (a voice-down horn still wants a paging Zone); typed zone Voice-Down. 17 Pages, check passes.
