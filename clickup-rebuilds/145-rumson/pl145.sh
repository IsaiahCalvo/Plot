# usage: pl145.sh SHEET FILE
cd /home/user/Plot; P="node bin/plot.mjs"; J="Rumson Paging"
r=$($P sheet plan "$J" $1 --file $2 --crop 380,540,7790,4820 --fit)
read bx by pi <<<$(echo "$r" | python3 -c "import json,sys;p=json.load(sys.stdin)['result']['plan'];print(p['box']['x'],p['box']['y'],p['pointIn'])")
f=$(python3 -c "print(round($bx+564*$pi,3),round($by+2700*$pi,3),sep=',')"); t=$(python3 -c "print(round($bx+7614*$pi,3),round($by+2700*$pi,3),sep=',')")
$P sheet scale "$J" $1 --from $f --to $t --length "630'" --snap '1" = 50'"'"'-0"' | python3 -c "import json,sys;r=json.load(sys.stdin);p=r['result']['plan'];print(p['box'],p['pointIn'],p['shown'],r['result'].get('warning'))"
