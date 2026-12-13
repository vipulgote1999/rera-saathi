# RERA Saathi: WebView JavascriptInterface bridge must survive shrinking.
-keepclassmembers class com.rerasaathi.MainActivity$ReraBridge {
    @android.webkit.JavascriptInterface <methods>;
}
