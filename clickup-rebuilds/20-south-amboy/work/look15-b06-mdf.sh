# Look pass 15, South Amboy B06: head end room settled (run from the plot build folder, PLOT_JOBS_ROOT set)
J="South Amboy"; C="MDF, Elementary School"
node bin/plot.mjs device tag "$J" ACP-P1-01 --at 0.55,-0.75
node bin/plot.mjs closet spot "$J" "$C" --sheet B06 --at 18.26,7.9 --label 18.26,8.72
node bin/plot.mjs closet edit "$J" "$C" --room "East of Rm 3"
for n in 1 2 3; do node bin/plot.mjs pathway edit "$J" B05/$n --to "MDF (East of Rm 3)"; done
node bin/plot.mjs device set "$J" ACP-P1-01 SVR-P1-01 --location "MDF, room east of Rm 3"
node bin/plot.mjs sheet notes "$J" B05 --edit 4 --text "Home runs on this floor end at the stair by Maintenance Storage and drop to the MDF on the ground floor (the room east of Rm 3, see B06). Field verify the path down, and add the drop and the ground floor run to each length on the Cable Schedule."
