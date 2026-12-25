# Job 49: Collins House, Bloomfield Township, Verkada cameras (ClickUp 17tn9e9y5p8)

- ClickUp: read only. Originals in 49-bloomfield-collins/originals/: layout.pdf (System Surveyor update, John Melluso, Nov 3, on the architect's sheet A2) and calculator.xlsm (Nov 3).
- Job: jobs/Bloomfield Collins House/ ("Collins House, Bloomfield Township, Cameras.plt", "Collins House Bloomfield Cameras.pdf"). Built Nov 14 on 0f45956b.
- 9 pages on 11x17. `job check` passes 11/11.
- 4 Verkada CH53-E multisensors at the exterior corners on library R13 (corner mount, large arm, pendant cap) with the calculator's square junction box; Plot adds the four 90 W injectors the calculator buys. Licenses 5 years (calculator).

## How it was built
1. Plan: the export stores the architect's A2 sheet turned (and shown upside down). Turned upright, plan legend and pad detail cut. Placed at its printed 1/4" = 1'-0" (Arch D, 5000 px = 36 in, 138.89 dpi), drawn at 1/8" to fit 11x17, cropped to the building.
2. Cameras at the survey's icons. The survey draws every CH53-E with the same four default cones (all pointing the same way), so headings were set by corner (outward), my pick.
3. One closet, MDF in the Office (field verify, EDC pick), existing wall and owner network; patch panel bought by EDC.

## Survey vs calculator
- Same 4 CH53-E (CH53-1TBE-HW), mounts and injectors line up with R13 plus the square junction box. Calculator counts no CAT6 runs (cabling at the minimum); Plot draws 4 new runs.

## Plot gaps and faults
Broken
1. Placing the same plan file again (`sheet plan --file`, then `--crop`) moved the picture about 2 in across the Sheet, and the four placed cameras stayed where they were: they ended off their corners until moved by hand. Replacing or re-cropping a plan should keep the picture under the Devices.

Missing
2. System Surveyor import again: four icons, but the multisensor cones in the export carry no aim (default fan), so even an import would have to guess headings.
3. Upside-down stored pictures: `sheet plan` has no --rotate; turned outside Plot.

## Open (EDC's picks, logged, never asked)
- MDF in the Office; camera aims outward by corner.

## Checked in Plot (Nov 14)
- Re-placing the same plan picture (fitted, scaled, or crop alone) kept the Devices on the plan in every try on the current branch; could not reproduce. If it comes back, note the exact sheet plan command.
- System Surveyor import now exists (`plot device import --system-surveyor layout.pdf`); a multisensor with several cones still gets no heading.
