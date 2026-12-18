import Flutter
import GoogleMaps
import UIKit

@main
@objc class AppDelegate: FlutterAppDelegate {
  override func application(
    _ application: UIApplication,
    didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]?
  ) -> Bool {
    if let key = Bundle.main.object(forInfoDictionaryKey: "GoogleMapsAPIKey") as? String,
       !key.isEmpty, !key.hasPrefix("$(") {
      GMSServices.provideAPIKey(key)
    }
    GeneratedPluginRegistrant.register(with: self)
    if let controller = window?.rootViewController as? FlutterViewController {
      let channel = FlutterMethodChannel(name: "com.rydo.captain/google_maps", binaryMessenger: controller.binaryMessenger)
      channel.setMethodCallHandler { call, result in
        if call.method == "openPhone" {
          guard let phone = call.arguments as? String,
                phone.range(of: "^\\+?[0-9]{7,15}$", options: .regularExpression) != nil,
                let url = URL(string: "tel:" + phone) else {
            result(FlutterError(code: "INVALID_PHONE", message: "Invalid phone number", details: nil))
            return
          }
          UIApplication.shared.open(url, options: [:]) { opened in result(opened) }
          return
        }
        guard call.method == "openDirections", let value = call.arguments as? String,
              let url = URL(string: value), url.scheme == "https",
              url.host == "www.google.com", url.path == "/maps/dir/" else {
          result(FlutterError(code: "INVALID_URL", message: "Invalid Google Maps URL", details: nil))
          return
        }
        UIApplication.shared.open(url, options: [:]) { opened in result(opened) }
      }
    }
    return super.application(application, didFinishLaunchingWithOptions: launchOptions)
  }
}
