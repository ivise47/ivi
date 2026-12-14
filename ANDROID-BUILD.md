# ساخت APK انتشار IVI

این پروژه با Capacitor بسته‌بندی می‌شود و APK انتشار از طریق GitHub Actions ساخته و امضا می‌شود.

## ۱. ساخت کلید امضای اختصاصی (فقط یک‌بار)

در ویندوز، PowerShell را باز کنید و دستور زیر را اجرا کنید. فایل کلید در پوشه کاربری شما ساخته می‌شود، نه داخل مخزن پروژه:

```powershell
keytool -genkeypair -v -keystore "$env:USERPROFILE\ivi-release.jks" -alias ivi-release -keyalg RSA -keysize 2048 -validity 10000
```

برای رمز Keystore و رمز کلید، رمزهای قوی و متفاوت انتخاب کنید و آن‌ها را در یک password manager امن نگه دارید. اگر درباره مشخصات گواهی پرسیده شد، اطلاعات واقعی یا نام عمومی پروژه را وارد کنید.

**فایل `ivi-release.jks` و رمزهای آن را هرگز در Git، GitHub، ایمیل عمومی یا ZIP سورس قرار ندهید.** حداقل دو نسخه پشتیبان رمزگذاری‌شده و آفلاین از فایل Keystore نگه دارید. گم‌شدن آن یعنی امکان امضای به‌روزرسانی‌های بعدی با همان هویت از بین می‌رود.

## ۲. افزودن GitHub Actions Secrets

در مخزن GitHub به مسیر **Settings → Secrets and variables → Actions → New repository secret** بروید و این چهار Secret را بسازید:

- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

برای تولید مقدار Base64 فایل Keystore در PowerShell اجرا کنید:

```powershell
[Convert]::ToBase64String([IO.File]::ReadAllBytes("$env:USERPROFILE\ivi-release.jks")) | Set-Clipboard
```

مقدار کپی‌شده را به‌عنوان `ANDROID_KEYSTORE_BASE64` ذخیره کنید. مقدار `ANDROID_KEY_ALIAS` برابر `ivi-release` است. رمزها را در Secretهای مربوط وارد کنید؛ آن‌ها را در فایل‌های پروژه ننویسید.

## ۳. ساخت APK

1. تغییرات پروژه را به شاخه `main` ارسال کنید.
2. در GitHub وارد **Actions** شوید.
3. گردش‌کار **Build IVI Android APK** را انتخاب کنید.
4. روی **Run workflow** بزنید.
5. پس از موفقیت، Artifact با نام `IVI-3.0.3-release-APK` را دانلود کنید.

فایل خروجی `app-release.apk` یک APK نسخه Release است که با کلید اختصاصی IVI امضا شده و امضای آن در فرایند ساخت بررسی می‌شود.

## هشدار مهم درباره نسخه‌های قبلی

نسخه‌های 3.0.1 و قبل از آن با کلید Debug امضا شده‌اند. اندروید اجازه نمی‌دهد APK جدید با کلید Release متفاوت به‌صورت به‌روزرسانی روی نسخه Debug نصب شود. برای نصب اولیه این نسخه باید نسخه Debug قبلی را حذف کنید؛ حذف برنامه ممکن است داده‌های محلی آن را پاک کند. پیش از حذف، از اطلاعات IVI خروجی پشتیبان JSON بگیرید. پس از نصب نسخه Release 3.0.2، نسخه‌های آینده از جمله 3.0.3 باید با همین Keystore امضا شوند و می‌توانند روی آن به‌روزرسانی شوند.

## شناسه و نسخه برنامه

- Application ID: `com.ivise47.ivi` (بدون تغییر)
- Version name: `3.0.3`
- Version code: `7`

این شناسه و Keystore را برای تمام نسخه‌های آینده حفظ کنید.
