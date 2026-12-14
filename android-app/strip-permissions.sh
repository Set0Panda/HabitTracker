#!/usr/bin/env bash
# The Health plugin declares access to many kinds of health data (and write access).
# This app only needs to READ steps, sleep and weight, so remove every other health permission from the manifest.
set -e
M=android/app/src/main/AndroidManifest.xml
grep -q 'xmlns:tools=' "$M" || sed -i 's#<manifest #<manifest xmlns:tools="http://schemas.android.com/tools" #' "$M"
types="ACTIVE_CALORIES_BURNED BASAL_BODY_TEMPERATURE BASAL_METABOLIC_RATE BLOOD_GLUCOSE BLOOD_PRESSURE BODY_FAT BODY_TEMPERATURE DISTANCE EXERCISE FLOORS_CLIMBED HEART_RATE HEART_RATE_VARIABILITY HEIGHT HYDRATION MINDFULNESS NUTRITION OXYGEN_SATURATION RESPIRATORY_RATE RESTING_HEART_RATE TOTAL_CALORIES_BURNED VO2_MAX"
lines=""
for t in $types; do
  lines="$lines    <uses-permission android:name=\"android.permission.health.READ_$t\" tools:node=\"remove\" />\n"
  lines="$lines    <uses-permission android:name=\"android.permission.health.WRITE_$t\" tools:node=\"remove\" />\n"
done
for t in STEPS SLEEP WEIGHT; do
  lines="$lines    <uses-permission android:name=\"android.permission.health.WRITE_$t\" tools:node=\"remove\" />\n"
done
# read data older than 30 days (the "full history" import); Health Connect asks the user for this separately
lines="$lines    <uses-permission android:name=\"android.permission.health.READ_HEALTH_DATA_HISTORY\" />\n"
lines="$lines    <uses-permission android:name=\"android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND\" />\n"
sed -i "s#</manifest>#${lines}</manifest>#" "$M"
echo "Stripped extra health permissions"; grep -c 'tools:node="remove"' "$M"
