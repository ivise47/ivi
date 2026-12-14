import fs from "node:fs";
import path from "node:path";

const javaRoot = path.resolve("android/app/src/main/java");
if (!fs.existsSync(javaRoot)) throw new Error("Generated Android Java source folder is missing.");
function findMain(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) { const found = findMain(full); if (found) return found; }
    else if (entry.name === "MainActivity.java") return full;
  }
  return null;
}
const mainFile = findMain(javaRoot);
if (!mainFile) throw new Error("Could not find generated MainActivity.java.");
let main = fs.readFileSync(mainFile, "utf8");
const packageMatch = main.match(/^package\s+([\w.]+)\s*;/m);
if (!packageMatch) throw new Error("Could not determine Android application package.");
const packageName = packageMatch[1];
const pluginFile = path.join(path.dirname(mainFile), "IVIDownloadPlugin.java");
const pluginSource = `package ${packageName};

import android.Manifest;
import android.content.ContentValues;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.JSObject;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

@CapacitorPlugin(name = "IVIDownload", permissions = {
    @Permission(alias = "storage", strings = { Manifest.permission.WRITE_EXTERNAL_STORAGE })
})
public class IVIDownloadPlugin extends Plugin {
    @PluginMethod
    public void saveToDownloads(PluginCall call) {
        String encoded = call.getString("data");
        String fileName = safeName(call.getString("fileName", "ivi-backup.json"));
        String mimeType = call.getString("mimeType", "application/octet-stream");
        if (encoded == null || encoded.isEmpty()) { call.reject("محتوای فایل پشتیبان خالی است."); return; }
        final byte[] bytes;
        try { bytes = Base64.decode(encoded, Base64.DEFAULT); }
        catch (Exception error) { call.reject("محتوای فایل پشتیبان قابل خواندن نیست.", error); return; }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            writeMediaStore(call, bytes, fileName, mimeType);
        } else if (getPermissionState("storage") == PermissionState.GRANTED) {
            writeLegacy(call, bytes, fileName);
        } else {
            requestPermissionForAlias("storage", call, "storagePermissionCallback");
        }
    }

    @PermissionCallback
    private void storagePermissionCallback(PluginCall call) {
        if (getPermissionState("storage") == PermissionState.GRANTED) {
            String encoded = call.getString("data");
            try { writeLegacy(call, Base64.decode(encoded, Base64.DEFAULT), safeName(call.getString("fileName", "ivi-backup.json"))); }
            catch (Exception error) { call.reject("ذخیره فایل پشتیبان انجام نشد.", error); }
        } else call.reject("اجازه ذخیره فایل در پوشه دانلود داده نشد.");
    }

    private void writeMediaStore(PluginCall call, byte[] bytes, String fileName, String mimeType) {
        Uri uri = null;
        try {
            ContentValues values = new ContentValues();
            values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
            values.put(MediaStore.MediaColumns.MIME_TYPE, mimeType);
            values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/IVI");
            values.put(MediaStore.MediaColumns.IS_PENDING, 1);
            uri = getContext().getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
            if (uri == null) throw new IllegalStateException("ساخت فایل در پوشه دانلود ممکن نشد.");
            try (OutputStream output = getContext().getContentResolver().openOutputStream(uri)) {
                if (output == null) throw new IllegalStateException("فایل برای نوشتن باز نشد.");
                output.write(bytes); output.flush();
            }
            ContentValues ready = new ContentValues(); ready.put(MediaStore.MediaColumns.IS_PENDING, 0);
            getContext().getContentResolver().update(uri, ready, null, null);
            JSObject result = new JSObject(); result.put("uri", uri.toString()); result.put("fileName", fileName);
            call.resolve(result);
        } catch (Exception error) {
            if (uri != null) try { getContext().getContentResolver().delete(uri, null, null); } catch (Exception ignored) {}
            call.reject("ذخیره فایل در پوشه دانلود انجام نشد.", error);
        }
    }

    @SuppressWarnings("deprecation")
    private void writeLegacy(PluginCall call, byte[] bytes, String fileName) {
        try {
            File folder = Environment.getExternalStoragePublicDirectory(Environment.DIRECTORY_DOWNLOADS);
            if (!folder.exists() && !folder.mkdirs()) throw new IllegalStateException("پوشه دانلود در دسترس نیست.");
            File target = new File(folder, fileName);
            try (FileOutputStream output = new FileOutputStream(target)) { output.write(bytes); output.flush(); output.getFD().sync(); }
            JSObject result = new JSObject(); result.put("filePath", target.getAbsolutePath()); result.put("fileName", fileName);
            call.resolve(result);
        } catch (Exception error) { call.reject("ذخیره فایل در پوشه دانلود انجام نشد.", error); }
    }

    private String safeName(String name) {
        if (name == null || name.trim().isEmpty()) return "ivi-backup.json";
        return name.replaceAll("[^A-Za-z0-9._-]", "_");
    }
}
`;
fs.writeFileSync(pluginFile, pluginSource, "utf8");
const manifestFile = path.resolve("android/app/src/main/AndroidManifest.xml");
if (!fs.existsSync(manifestFile)) throw new Error("Generated AndroidManifest.xml is missing.");
let manifest = fs.readFileSync(manifestFile, "utf8");
if (!manifest.includes("android.permission.WRITE_EXTERNAL_STORAGE")) {
  manifest = manifest.replace(/<manifest\b[^>]*>/, (tag) => `${tag}\n    <uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />`);
  fs.writeFileSync(manifestFile, manifest, "utf8");
}
if (!main.includes("registerPlugin(IVIDownloadPlugin.class)")) {
  const classOpen = /public\s+class\s+MainActivity\s+extends\s+BridgeActivity\s*\{/;
  if (!classOpen.test(main)) throw new Error("MainActivity does not match the expected Capacitor BridgeActivity structure.");
  main = main.replace(classOpen, `$&\n    @Override\n    public void onCreate(android.os.Bundle savedInstanceState) {\n        registerPlugin(IVIDownloadPlugin.class);\n        super.onCreate(savedInstanceState);\n    }\n`);
  fs.writeFileSync(mainFile, main, "utf8");
}
console.log("IVI Downloads plugin installed and registered.");
