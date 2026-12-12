# look pass 16b: closet spots into their rooms (run from w33 with PLOT_JOBS_ROOT set)
J="South Amboy"
node bin/plot.mjs closet edit "$J" "MDF, Middle/High School" --room "255"
node bin/plot.mjs device set "$J" ACP-1-01 ACP-1-02 ACP-1-03 SVR-1-01 --location "MDF, Room 255"
node bin/plot.mjs closet spot "$J" "MDF, Middle/High School" --sheet B02 --at 5.661,16.796 --label 6.624,14.017 --knee 6.624,15.892
node bin/plot.mjs closet spot "$J" "IDF 1, Middle/High School" --sheet B03 --at 12.422,19.352 --label 12.65,19.98
