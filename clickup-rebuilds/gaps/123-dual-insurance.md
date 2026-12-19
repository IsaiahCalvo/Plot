# Job 123: Dual Insurance, Suite 2915 (NYC) Verkada intercom door + server room (ClickUp 86ajnb5aw)

- Job: jobs/Dual Insurance NYC/. Built Nov 14 on 3f22cebe plan-less from the task text only (no files on the task: the estimate workbook and reception photo it names are not attached). Nitor (Verkada dealer) furnishes all Verkada gear; EDC furnishes the rest and installs. 10 Pages, job check passes.
- Built: closet "Server Room" (floor 29, existing rack, network by others). D-29-01 front entrance glass pair on library A16 (TD33 intercom by Nitor, Schlage M420 + glass kit, Assa XMS2 PIR, 623RD-EX, fire alarm release); D-29-02 server room on A5 (AD34 by Nitor, HES 1006 strike as the optional open item, GRI 4460A, XMS2). ACP-29-01 AC12 and C-29-01 CM42 set owner (Nitor); SV-29-01 SV21 on a copy of job 111's SV23 Typical with key 1 retyped. Cable lengths typed (plan-less). AL600ULACM and the 150 ft fire panel run by `bom add`. Licenses none (Nitor).
- Estimate compare (task text): M420 1, 623RD EX 1, XMS2 1, AL600ULACM 1 match; Plot adds a GRI contact at the front door (M420 has a bond sensor) and at the server room, and an XMS2 at the server room (not on the estimate).

1. FIXED (lead thread, Nov 14, same fix as 116 gap 2: the AL600ULACM is bought on this job now; the hand `bom add` LPS row doubles it and can go) GAP Owner panel makes the lock supply "by others" again: the AC12 is Nitor's, but EDC buys the AL600ULACM; had to `bom add` it (116 gap, still on 3f22cebe).
2. GAP No "furnished by another dealer" role: Nitor supplies Verkada, EDC installs. `owner` status (OF) is the nearest, but on a door the Verkada reader/intercom must be a byOthers key row so the EDC lock still buys; the row text then says "owner furnished". A furnished-by name (Nitor) on Devices / key rows would print right.
3. WARNING FIXED (d635e3f9: `typical swap-part <job> <code> <key> --as "<maker> <part>"` keeps the drawn part's art and terminals under the typed name, so the row and drawing agree and Issue stops warning; the warning now names this fix.) The library still lacks real XMS2 / SV21 parts. GAP Library lacks Assa XMS2 PIR and Verkada SV21 (only SV23): typed rows warn "drawing still draws SCAN 2B / SV23".
4. GAP Glass door pair: A16 is a single-leaf maglock door; the front entrance is a pair of glass doors with a header-mounted M420 kit. No glass-pair maglock Typical (A15 is a strike pair).
5. GAP Fire alarm interface run to a fire panel at an unknown spot has no Device or cable type; `fireRelease Yes` prints but no cable to the FACP is drawn or bought. Done by `bom add`.
6. GAP Open items (server room door electrified? strike optional) have no "optional / alternate" marking on Devices or BOM rows.
7. NOTE Plan-less job with typed lengths; no floor plan on the task.

## Re-check Nov 15 on lead ece55dc1
Job re-issued and `job check` passes (10 Pages). Open items tested again:
- 2 still (no furnished-by-dealer role).
- 3 still: issue still warns that A2 draws SCAN 2B and M1 draws SV23.
- 4 still (no glass-pair maglock Typical).
- 5 still (no fire alarm interface cable or Device).
- 6 still (no optional/alternate marking).
