package com.rydo.captain

import android.content.Intent
import android.net.Uri
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodChannel

class MainActivity : FlutterActivity() {
    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "com.rydo.captain/google_maps")
            .setMethodCallHandler { call, result ->
                if (call.method == "openPhone") {
                    val phone = call.arguments as? String
                    if (phone == null || !Regex("^\\+?[0-9]{7,15}$").matches(phone)) {
                        result.error("INVALID_PHONE", "Invalid phone number", null)
                        return@setMethodCallHandler
                    }
                    try {
                        startActivity(Intent(Intent.ACTION_DIAL, Uri.fromParts("tel", phone, null)))
                        result.success(true)
                    } catch (_: Exception) { result.success(false) }
                    return@setMethodCallHandler
                }
                if (call.method != "openDirections") {
                    result.notImplemented()
                    return@setMethodCallHandler
                }
                val url = call.arguments as? String
                val uri = url?.let { Uri.parse(it) }
                if (uri?.scheme != "https" || uri.host != "www.google.com" || uri.path != "/maps/dir/") {
                    result.error("INVALID_URL", "Invalid Google Maps URL", null)
                    return@setMethodCallHandler
                }
                try {
                    startActivity(Intent(Intent.ACTION_VIEW, uri))
                    result.success(true)
                } catch (_: Exception) {
                    result.success(false)
                }
            }
    }
}
