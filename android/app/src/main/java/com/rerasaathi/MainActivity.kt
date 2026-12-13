package com.rerasaathi

import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.appcompat.app.AppCompatActivity
import com.google.android.material.bottomnavigation.BottomNavigationView

/**
 * RERA Saathi companion app (Open Agentic Web spec section 7, mobile extension).
 *
 * A permission-bound WebView shell for the agentic website: it loads the
 * published site (with its browser agent runtime), adds native navigation
 * deep links, and exposes one narrow JavaScript bridge, `ReraSaathi.share`,
 * so the page can hand text to the Android share sheet. No credentials are
 * handled by the app: LLM keys stay in the WebView's origin storage, managed
 * by the site's own runtime settings.
 */
class MainActivity : AppCompatActivity() {

    private lateinit var webView: WebView

    /** Bridge exposed to the site as window.ReraSaathi. */
    inner class ReraBridge {
        @JavascriptInterface
        fun share(title: String?, text: String?, url: String?) {
            val payload = listOfNotNull(text, url).joinToString("\n")
            val intent = Intent(Intent.ACTION_SEND).apply {
                type = "text/plain"
                putExtra(Intent.EXTRA_SUBJECT, title ?: "RERA Saathi")
                putExtra(Intent.EXTRA_TEXT, payload)
            }
            runOnUiThread {
                startActivity(Intent.createChooser(intent, "Share via"))
            }
        }

        @JavascriptInterface
        fun openExternal(url: String?) {
            if (url.isNullOrBlank()) return
            runOnUiThread {
                startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
            }
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_main)

        webView = findViewById(R.id.webView)
        webView.settings.apply {
            javaScriptEnabled = true
            domStorageEnabled = true
            loadWithOverviewMode = true
            useWideViewPort = true
        }
        webView.addJavascriptInterface(ReraBridge(), "ReraSaathi")
        webView.webChromeClient = WebChromeClient()
        webView.webViewClient = object : WebViewClient() {
            override fun shouldOverrideUrlLoading(
                view: WebView?,
                request: WebResourceRequest?
            ): Boolean {
                val host = request?.url?.host ?: return false
                val siteHost = Uri.parse(BuildConfig.SITE_URL).host
                // Keep the agentic site inside the app; send other hosts out.
                return host != siteHost
            }
        }
        webView.loadUrl(BuildConfig.SITE_URL)

        val nav = findViewById<BottomNavigationView>(R.id.bottomNav)
        nav.labelVisibilityMode = BottomNavigationView.LABEL_VISIBILITY_LABELED
        nav.menu.add(0, ITEM_CHECK, 0, R.string.nav_check)
        nav.menu.add(0, ITEM_ASSISTANT, 1, R.string.nav_assistant)
        nav.menu.add(0, ITEM_RECEIPTS, 2, R.string.nav_receipts)
        nav.menu.add(0, ITEM_SHARE, 3, R.string.nav_share)
        nav.setOnItemSelectedListener { item ->
            when (item.itemId) {
                ITEM_CHECK -> webView.loadUrl(BuildConfig.SITE_URL + "#check")
                ITEM_ASSISTANT -> webView.loadUrl(BuildConfig.SITE_URL + "#assistant")
                ITEM_RECEIPTS -> webView.loadUrl(BuildConfig.SITE_URL + "#receipts")
                ITEM_SHARE -> shareCurrentPage()
            }
            true
        }
    }

    private fun shareCurrentPage() {
        val url = webView.url ?: BuildConfig.SITE_URL
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "RERA Saathi")
            putExtra(Intent.EXTRA_TEXT, "Check a MahaRERA project before you book: $url")
        }
        startActivity(Intent.createChooser(intent, "Share via"))
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        if (webView.canGoBack()) webView.goBack() else super.onBackPressed()
    }

    companion object {
        private const val ITEM_CHECK = 1
        private const val ITEM_ASSISTANT = 2
        private const val ITEM_RECEIPTS = 3
        private const val ITEM_SHARE = 4
    }
}
