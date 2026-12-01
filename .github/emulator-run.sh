#!/usr/bin/env bash
# Plain emulator side of the benchmark: boot already done by the emulator action when this starts.
N=$1
T_BOOTED=$(date +%s.%N); T_START=$(cat /tmp/t_start)
adb shell screenrecord --time-limit 180 /sdcard/rec.mp4 >/dev/null 2>&1 &
RP=$!
adb install -r firefox.apk
T_INSTALLED=$(date +%s.%N)
ACT=$(adb shell cmd package resolve-activity --brief org.mozilla.firefox | tail -1 | tr -d '\r')
echo "launch activity: $ACT"
appium --base-path / --default-capabilities "{\"appium:appActivity\":\"${ACT#*/}\",\"appium:appWaitActivity\":\"*\"}" > appium.log 2>&1 &
for i in $(seq 1 60); do curl -fs http://127.0.0.1:4723/status >/dev/null && break; sleep 1; done
T_READY=$(date +%s.%N)
export SPAWNDROID_WD_URL=http://127.0.0.1:4723/ SPAWNDROID_UDID=emulator-5554 SPAWNDROID_APP_PACKAGE=org.mozilla.firefox
cd firefox-case-study
TAG=em$N npx mocha test/ff.test.mjs --timeout 90000 --reporter mocha-junit-reporter --reporter-options mochaFile=../junit-emulator-$N.xml > ../mocha-em$N.log 2>&1
RC=$?
if [ $RC -ne 0 ]; then echo "::error title=EMULATOR-DIAG::$(head -c 700 ../mocha-em$N.log | tr '\n' ' ') APPIUM: $(grep -iE 'error|fail' ../appium.log | tail -n 4 | cut -c1-250 | tr '\n' ' ')"; fi
T_END=$(date +%s.%N)
cd ..
kill -INT $RP 2>/dev/null; sleep 2; adb pull /sdcard/rec.mp4 screenrecord-$N.mp4 || true
python3 - "$N" "$T_START" "$T_BOOTED" "$T_INSTALLED" "$T_READY" "$T_END" "$RC" <<'PY'
import json,sys
n,a,b,c,d,e,rc=sys.argv[1:]; a,b,c,d,e=map(float,(a,b,c,d,e))
o={'run':int(n),'where':'github-emulator','exit':int(rc),'start_to_emulator_booted_s':round(b-a,1),'install_s':round(c-b,1),'appium_ready_s':round(d-c,1),'start_to_suite_start_s':round(d-a,1),'suite_s':round(e-d,1)}
print(json.dumps(o)); open(f'timings-emulator-{n}.json','w').write(json.dumps(o))
PY
exit $RC
