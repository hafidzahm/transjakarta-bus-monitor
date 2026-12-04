package com.busmonitor.tj;

import android.Manifest;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Bundle;
import android.webkit.GeolocationPermissions;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

/**
 * Satu-satunya Activity: WebView yang memuat bundle React lokal
 * (file:///android_asset/www/index.html, build dengan VITE_DIRECT_MODE=1
 * dan --base ./). Tidak ada kode native lain, tidak ada tracking, tidak
 * ada kredensial yang disimpan. Token guest TJ hanya hidup di memori
 * JavaScript selama app berjalan, sama seperti halaman HTML lama.
 *
 * Catatan jaringan (jujur): WebSocket MQTT ke wss://mqtt.tj.co.id:8084
 * tunduk pada jaringan HP yang sama seperti di Chrome — bila operator
 * seluler memblokir port 8084, live gagal di APK maupun di browser, dan
 * solusinya WiFi/VPN, bukan trik di app ini.
 */
public class MainActivity extends Activity {
    private WebView webView;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        webView = new WebView(this);
        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setDatabaseEnabled(true);
        settings.setAllowFileAccess(true);
        settings.setAllowContentAccess(true);
        // Bundle web dimuat dari file:///android_asset: tanpa dua izin ini,
        // halaman file:// tidak boleh memuat skrip/modul dari file lain
        // maupun fetch ke API https — halaman jadi blank meski tidak crash.
        settings.setAllowFileAccessFromFileURLs(true);
        settings.setAllowUniversalAccessFromFileURLs(true);
        settings.setGeolocationEnabled(true);
        // Semua sumber data app ini https/wss, jadi tidak ada mixed content
        // yang perlu diizinkan; biarkan default (blokir http di halaman https).
        webView.setWebViewClient(new WebViewClient() {
            @Override
            public boolean shouldOverrideUrlLoading(WebView view, String url) {
                // Halaman lokal tetap di WebView; tautan luar dibuka browser.
                if (url != null && url.startsWith("file:///android_asset/")) {
                    return false;
                }
                try {
                    startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url)));
                } catch (Exception ignored) {
                    // Bila tidak ada browser yang bisa membuka tautan, diam saja.
                }
                return true;
            }
        });
        webView.setWebChromeClient(new WebChromeClient() {
            @Override
            public void onGeolocationPermissionsShowPrompt(String origin, GeolocationPermissions.Callback callback) {
                // "Cari halte di sekitar saya" memakai geolocation browser.
                // Bila izin lokasi sudah diberikan, izinkan; bila belum,
                // minta izin dan tolak prompt ini dulu (pengguna bisa
                // mengetuk tombol itu lagi setelah izin diberikan).
                if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                    callback.invoke(origin, true, false);
                } else {
                    requestPermissions(new String[]{Manifest.permission.ACCESS_FINE_LOCATION}, 1);
                    callback.invoke(origin, false, false);
                }
            }
        });
        setContentView(webView);
        webView.loadUrl("file:///android_asset/www/index.html");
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
            webView.destroy();
            webView = null;
        }
        super.onDestroy();
    }
}
