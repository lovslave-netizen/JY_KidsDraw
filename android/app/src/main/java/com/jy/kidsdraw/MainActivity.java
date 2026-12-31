package com.jy.kidsdraw;

import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.graphics.Insets;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;

/** 앱 안에 담긴 웹 게임(assets/www)을 보여 준다. 인터넷을 쓰지 않는다. */
public class MainActivity extends Activity {
    private static final String HOST = "kidsdraw.local";
    private WebView web;

    @Override
    protected void onCreate(Bundle saved) {
        super.onCreate(saved);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.desk));
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        WebSettings settings = web.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setTextZoom(100);
        web.addJavascriptInterface(new SaveBridge(), "AndroidSave");
        web.setWebViewClient(new WebViewClient() {
            @Override
            public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
                return load(request.getUrl());
            }

            @Override
            public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return !HOST.equals(request.getUrl().getHost());
            }
        });

        FrameLayout root = new FrameLayout(this);
        root.addView(web);
        setContentView(root);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            // 카메라 구멍에 버튼이 가리지 않게 그만큼 띄운다.
            root.setOnApplyWindowInsetsListener((view, insets) -> {
                Insets cut = insets.getInsets(WindowInsets.Type.displayCutout());
                view.setPadding(cut.left, cut.top, cut.right, cut.bottom);
                return WindowInsets.CONSUMED;
            });
        }
        web.loadUrl("https://" + HOST + "/index.html");
    }

    private WebResourceResponse load(Uri uri) {
        String path = uri.getPath() == null ? "" : uri.getPath();
        if (HOST.equals(uri.getHost()) && !path.contains("..")) {
            try {
                return new WebResourceResponse(mimeOf(path), "utf-8", getAssets().open("www" + path));
            } catch (IOException ignored) {
                // 아래에서 404 로 답한다
            }
        }
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
    }

    private static String mimeOf(String path) {
        switch (path.substring(path.lastIndexOf('.') + 1)) {
            case "html": return "text/html";
            case "js": return "text/javascript";
            case "css": return "text/css";
            case "png": return "image/png";
            case "mp3": return "audio/mpeg";
            default: return "application/json";
        }
    }

    /** 아이가 실수로 앱을 벗어나지 않게 상태 줄과 아래 단추를 숨긴다. */
    @Override
    public void onWindowFocusChanged(boolean focused) {
        super.onWindowFocusChanged(focused);
        if (!focused) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController bars = getWindow().getInsetsController();
            if (bars == null) return;
            bars.setSystemBarsBehavior(WindowInsetsController.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
            bars.hide(WindowInsets.Type.systemBars());
        } else {
            getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                    | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION);
        }
    }

    /** 그리는 중이면 그림 고르기로, 고르기 화면이면 앱을 뒤로 보내 그림을 남겨 둔다. */
    @Override
    public void onBackPressed() {
        if (web.canGoBack()) web.goBack();
        else moveTaskToBack(true);
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    /** 완성된 그림 PNG 를 갤러리(Pictures/JY_KidsDraw)에 바로 저장한다. */
    private final class SaveBridge {
        @JavascriptInterface
        public boolean savePng(String base64Png, String rawName) {
            if (base64Png == null || base64Png.isEmpty()) return false;
            String safeName = (rawName == null ? "kidsdraw.png" : rawName).replaceAll("[^a-zA-Z0-9._-]", "_");
            if (!safeName.endsWith(".png")) safeName += ".png";
            ContentResolver resolver = getContentResolver();
            Uri uri = null;
            try {
                byte[] bytes = Base64.decode(base64Png, Base64.DEFAULT);
                ContentValues values = new ContentValues();
                values.put(MediaStore.Images.Media.DISPLAY_NAME, safeName);
                values.put(MediaStore.Images.Media.MIME_TYPE, "image/png");
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/JY_KidsDraw");
                    values.put(MediaStore.Images.Media.IS_PENDING, 1);
                }
                uri = resolver.insert(MediaStore.Images.Media.EXTERNAL_CONTENT_URI, values);
                if (uri == null) return false;
                try (OutputStream out = resolver.openOutputStream(uri)) {
                    if (out == null) {
                        resolver.delete(uri, null, null);
                        return false;
                    }
                    out.write(bytes);
                    out.flush();
                }
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                    ContentValues done = new ContentValues();
                    done.put(MediaStore.Images.Media.IS_PENDING, 0);
                    resolver.update(uri, done, null, null);
                }
                return true;
            } catch (Exception ignored) {
                if (uri != null) {
                    try {
                        resolver.delete(uri, null, null);
                    } catch (Exception ignored2) {
                        // 정리 실패는 무시한다
                    }
                }
                return false;
            }
        }
    }
}
