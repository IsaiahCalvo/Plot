# Job 66: Hopatcong PD, Modick Park cameras and radio link (ClickUp 86aam6fnk, fourth site)

- Same task and design (pages 2 and 3, "Modick Park Camera and Radio Link Updates") with modick-calculator.xlsm. The optional PTZ alternative (its own calculator) was left out. Work files in 63-hopatcong-pd/work/modick/.
- Job: jobs/Hopatcong Modick Park/ ("Hopatcong Modick Park, Video Surveillance and Radio Link.plt", "Hopatcong Modick Park Cameras and Radio Link.pdf"). Built Nov 14 on df9aae89.
- 15 pages on 11x17. `job check` passes 11/11. 5 Devices: Viper radio on the PD building (replaces the old link), receivers on the basketball court and gazebo poles, a CH52-E on each pole at about 16 ft.

## How it was built
- B01 Radio Link Overview (design page 2 aerial, scale from the design's "~400 ft, 800 ft" link lengths, fitted to the Viewport so it prints 1" = 137'-0 5/8"), B02 Modick Park Camera Plan (page 3 aerial, 1" = 50').
- Closets: PD Comm Room (existing, PD network and rack by others; the radio's injector and surge from the M1 Typical), two pole closets with NetWaySP8WP. Typical R1 (CH52-E pole + large arm + pendant). BOM rows: 2 PMK1, lift. Pole cable lengths typed 15 ft. Licenses 5 years.

## Plot vs the design and calculator
- Calculator: 2 CH52-E, 2 arms, 2 pendants, 2 pole mounts, 2 four-sensor 5-year licenses, 1 i11t, 2 i31r, 2 NetwaySP8WP, 2 PMK1, lift: all in Plot.
- Design vs calculator: the design text names a Viper 150-I32R at the PD (point-to-multipoint) and 150-i31T at the poles, and NetWay4EWPX enclosures; the calculator prices 150-i11t, 150-i31r and NetwaySP8WP. I used the calculator's parts and note it here: one i11t usually can't serve two remotes, so the PD radio should be checked.
- Plot adds pipe masts, plywood and ground bars (by others) to each radio and a PoE injector per radio; only the PD radio needs the injector.

## Plot gaps and faults
1. Same radio Typical extras as job 63 gap 1.
2. A wide site picture with a nonstandard guessed scale: `--snap` gives either a tiny plan in a corner (1" = 200') or one too wide (1" = 100'); `resize-plan --fit` fills the Viewport but prints an odd scale (1" = 137'-0 5/8"). A "largest standard scale that fits" choice would help (sheet plan does this for PDFs with a printed scale only).
3. A camera on a pole closet's own pole on another Sheet gets no length ("no home run and no tag" on that Sheet); typed by hand.
4. No point-to-multipoint link on the riser: one radio feeding two remote radios.

- Radio extras (job 63 gap 1): fixed in PR #386 by library M15 (wall or pole radio fed by the switch's PoE port, no mast, plywood, ground bar, injector or surge).

## Re-check Nov 15 on lead 0aaea6f1 (rebuild thread)
Re-issued: 15 Pages, check passes, no warnings. Items 1-4 not re-tested (no warning ties to them).
