import fs from 'node:fs';

const gradleFile = 'android/app/build.gradle';
if (!fs.existsSync(gradleFile)) {
  throw new Error('Android app Gradle file was not generated.');
}

const required = [
  'ANDROID_KEYSTORE_FILE',
  'ANDROID_KEYSTORE_PASSWORD',
  'ANDROID_KEY_ALIAS',
  'ANDROID_KEY_PASSWORD',
];
const missing = required.filter((name) => !process.env[name]);
if (missing.length) {
  throw new Error(`Missing GitHub signing secrets/environment values: ${missing.join(', ')}`);
}

let gradle = fs.readFileSync(gradleFile, 'utf8');
if (gradle.includes('IVI_RELEASE_SIGNING_CONFIG')) {
  throw new Error('Release signing configuration already exists; refusing to insert it twice.');
}

const androidOpen = /android\s*\{/;
if (!androidOpen.test(gradle)) {
  throw new Error('Could not locate android { } block in generated app/build.gradle.');
}

gradle = gradle.replace(androidOpen, (match) => `${match}\n    // IVI_RELEASE_SIGNING_CONFIG\n    signingConfigs {\n        release {\n            storeFile file(System.getenv('ANDROID_KEYSTORE_FILE'))\n            storePassword System.getenv('ANDROID_KEYSTORE_PASSWORD')\n            keyAlias System.getenv('ANDROID_KEY_ALIAS')\n            keyPassword System.getenv('ANDROID_KEY_PASSWORD')\n        }\n    }\n`);

const releaseBuildType = /(buildTypes\s*\{\s*release\s*\{)/;
if (!releaseBuildType.test(gradle)) {
  throw new Error('Could not locate buildTypes { release { } } in generated app/build.gradle.');
}
gradle = gradle.replace(releaseBuildType, '$1\n            signingConfig signingConfigs.release');
fs.writeFileSync(gradleFile, gradle, 'utf8');
console.log('IVI release signing configuration added.');
