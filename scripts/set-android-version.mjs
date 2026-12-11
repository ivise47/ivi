import fs from "node:fs";

const gradleFile = "android/app/build.gradle";
if (!fs.existsSync(gradleFile)) throw new Error("Android app Gradle file was not generated.");

let gradle = fs.readFileSync(gradleFile, "utf8");
if (!/versionCode\s+\d+/.test(gradle) || !/versionName\s+["'][^"']+["']/.test(gradle)) {
  throw new Error("Could not locate Android versionCode/versionName in build.gradle.");
}
gradle = gradle.replace(/versionCode\s+\d+/, "versionCode 2");
gradle = gradle.replace(/versionName\s+["'][^"']+["']/, 'versionName "1.0.1"');
fs.writeFileSync(gradleFile, gradle, "utf8");
console.log("Android version set to 1.0.1 (versionCode 2).");
