package com.rehla.students;

import android.app.Activity;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.os.Environment;
import android.os.Handler;
import android.os.Looper;
import android.provider.MediaStore;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.OutputStream;
import java.util.Base64;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public final class MainActivity extends Activity {
    private static final String APP_URL = "https://rehla-bay.vercel.app/";
    private static final String APP_HOST = "rehla-bay.vercel.app";
    private static final int MAX_DOWNLOAD_BYTES = 20 * 1024 * 1024;

    private final ExecutorService downloadExecutor = Executors.newSingleThreadExecutor();
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().setStatusBarColor(getColor(R.color.app_background));
        getWindow().setNavigationBarColor(getColor(R.color.app_background));

        webView = new WebView(this);
        webView.setLayoutParams(new ViewGroup.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                ViewGroup.LayoutParams.MATCH_PARENT
        ));
        webView.setBackgroundColor(getColor(R.color.app_background));

        webView.getSettings().setJavaScriptEnabled(true);
        webView.getSettings().setDomStorageEnabled(true);
        webView.getSettings().setAllowFileAccess(false);
        webView.getSettings().setAllowContentAccess(false);
        webView.getSettings().setSupportMultipleWindows(false);
        webView.setWebChromeClient(new WebChromeClient());
        webView.addJavascriptInterface(new DownloadBridge(), "RehlaAndroid");
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                Uri uri = request.getUrl();
                if ("tel".equalsIgnoreCase(uri.getScheme())) {
                    startActivity(new Intent(Intent.ACTION_DIAL, uri));
                    return true;
                }
                return !isTrustedAppUrl(uri);
            }
        });

        CookieManager cookies = CookieManager.getInstance();
        cookies.setAcceptCookie(true);
        cookies.setAcceptThirdPartyCookies(webView, false);

        setContentView(webView);
        webView.loadUrl(APP_URL);
    }

    private boolean isTrustedAppUrl(Uri uri) {
        return "https".equalsIgnoreCase(uri.getScheme())
                && APP_HOST.equalsIgnoreCase(uri.getHost())
                && (uri.getPort() == -1 || uri.getPort() == 443);
    }

    @Override
    public void onBackPressed() {
        if (webView != null && webView.canGoBack()) {
            webView.goBack();
        } else {
            super.onBackPressed();
        }
    }

    @Override
    protected void onDestroy() {
        if (webView != null) {
            webView.removeJavascriptInterface("RehlaAndroid");
            webView.destroy();
            webView = null;
        }
        downloadExecutor.shutdown();
        super.onDestroy();
    }

    private final class DownloadBridge {
        @JavascriptInterface
        public void saveFile(String encodedContent, String requestedName, String mimeType) {
            if (!"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet".equals(mimeType)) {
                showMessage("نوع الملف غير مدعوم.");
                return;
            }
            if (encodedContent == null || encodedContent.length() > (MAX_DOWNLOAD_BYTES * 4L / 3L) + 8) {
                showMessage("ملف Excel أكبر من الحجم المسموح.");
                return;
            }

            downloadExecutor.execute(() -> {
                Uri savedFile = null;
                try {
                    byte[] content = Base64.getDecoder().decode(encodedContent);
                    if (content.length > MAX_DOWNLOAD_BYTES) {
                        throw new IllegalArgumentException("File exceeds the download limit.");
                    }

                    String fileName = sanitizeFileName(requestedName);
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, fileName);
                    values.put(MediaStore.MediaColumns.MIME_TYPE,
                            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH,
                            Environment.DIRECTORY_DOWNLOADS + "/Rehla");
                    values.put(MediaStore.MediaColumns.IS_PENDING, 1);

                    Uri collection = MediaStore.Downloads.getContentUri(
                            MediaStore.VOLUME_EXTERNAL_PRIMARY
                    );
                    savedFile = getContentResolver().insert(collection, values);
                    if (savedFile == null) {
                        throw new IllegalStateException("Could not create download.");
                    }

                    try (OutputStream output = getContentResolver().openOutputStream(savedFile)) {
                        if (output == null) {
                            throw new IllegalStateException("Could not open download.");
                        }
                        output.write(content);
                    }

                    ContentValues completed = new ContentValues();
                    completed.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    getContentResolver().update(savedFile, completed, null, null);
                    showMessage("تم حفظ ملف Excel في مجلد التنزيلات.");
                } catch (Exception error) {
                    if (savedFile != null) {
                        getContentResolver().delete(savedFile, null, null);
                    }
                    showMessage("تعذر حفظ ملف Excel.");
                }
            });
        }

        private String sanitizeFileName(String requestedName) {
            if (requestedName == null) return "سجل-الطلاب.xlsx";
            String safeName = requestedName.replaceAll("[^\\p{L}\\p{N}._-]", "_");
            if (safeName.isEmpty() || safeName.length() > 100) return "سجل-الطلاب.xlsx";
            return safeName.endsWith(".xlsx") ? safeName : safeName + ".xlsx";
        }

        private void showMessage(String message) {
            mainHandler.post(() -> Toast.makeText(MainActivity.this, message, Toast.LENGTH_LONG).show());
        }
    }
}
