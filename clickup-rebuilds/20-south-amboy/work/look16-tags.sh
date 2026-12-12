# South Amboy look pass 16: bubbles off names (tags only), the MDF tag's words, the B06 note. usage: tags.sh (PLOT_JOBS_ROOT set, run from the build folder)
J="South Amboy"
node bin/plot.mjs device tag "$J" PIM-1-01 --at -2.69,-0.05
node bin/plot.mjs device tag "$J" CR-1-39 --at -0.44,-1.27
node bin/plot.mjs device tag "$J" CR-1-34 --at 0.31,0.42
node bin/plot.mjs device tag "$J" CR-1-03 --at 0,0.55
node bin/plot.mjs device tag "$J" CR-1-01 --at 0.79,0.08
node bin/plot.mjs device tag "$J" CR-1-13 --at 0,0.55
node bin/plot.mjs device tag "$J" CR-1-37 --at 0.84,-1.64
node bin/plot.mjs closet spot "$J" "MDF, Middle/High School" --sheet B02 --label 7.969,13.907
node bin/plot.mjs sheet notes "$J" B06 --add "The head end room has no name on the school's plan. Confirm the room's name and number with the school."
node bin/plot.mjs device tag "$J" GWE-1-12 --at -0.45,-0.66
node bin/plot.mjs device symbol "$J" CR-1-40 --by=0.14,-0.1
